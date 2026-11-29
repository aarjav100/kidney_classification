"""
LLM Vision Integration Service
- Handles multimodal vision LLM communication (OpenAI-compatible, Anthropic, Custom, or Mock)
- Configurable timeout, exponential backoff retries, and strict output parsing
- Ensures no patient images or PHI leak into logs
"""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import re
import time
from typing import Dict, Any, Tuple
import httpx
from fastapi import HTTPException, status

from app.config import settings

logger = logging.getLogger("renalscan.llm_service")

# Medical system prompt providing strict clinical guidance and JSON format requirements
SYSTEM_PROMPT = (
    "You are an expert AI clinical radiologist assistant specializing in abdominal and renal CT scans. "
    "Analyze the provided computed tomography (CT) slice image with meticulous clinical precision.\n\n"
    "Your tasks:\n"
    "1. Examine both kidneys, collecting systems, renal parenchyma, renal vasculature, and adjacent structures.\n"
    "2. Identify any notable features, including:\n"
    "   - Normal variants\n"
    "   - Simple or complex cysts (Bosniak categorization if applicable)\n"
    "   - Nephrolithiasis or urolithiasis (hyperdense stones, size/location)\n"
    "   - Solid or heterogeneous renal masses / suspected neoplasia\n"
    "   - Hydronephrosis, perinephric stranding, or architectural distortion\n"
    "3. Formulate a structured diagnostic report strictly as a valid JSON object matching this schema:\n"
    "{\n"
    '  "findings": "<Detailed anatomical observations and descriptions of tissue density, contours, and lesions>",\n'
    '  "impression": "<Concise diagnostic conclusion and synthesis of primary clinical findings>",\n'
    '  "confidence_notes": "<Observations on image resolution, artifacts, slice level, or differential diagnoses>"\n'
    "}\n"
    "IMPORTANT: Do not return any text before or after the JSON. Return only the raw JSON object."
)


def is_retryable_exception(exc: BaseException) -> bool:
    """Retry on network timeouts, connection drops, or transient 5xx/429 HTTP statuses."""
    if isinstance(exc, (httpx.TimeoutException, httpx.ConnectError, httpx.NetworkError)):
        return True
    if isinstance(exc, httpx.HTTPStatusError):
        # 429 Too Many Requests, 500, 502, 503, 504
        return exc.response.status_code in (429, 500, 502, 503, 504)
    return False


class LLMService:

    @classmethod
    def _parse_llm_json(cls, raw_text: str) -> Dict[str, str]:
        """
        Robustly extracts JSON even if the model wraps it with markdown fences
        or surrounding conversational text.
        """
        cleaned = raw_text.strip()
        # Remove markdown code blocks if present
        if cleaned.startswith("```"):
            cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
            cleaned = re.sub(r"\s*```$", "", cleaned)
            cleaned = cleaned.strip()

        # Direct parse attempt
        try:
            parsed = json.loads(cleaned)
            if isinstance(parsed, dict) and "findings" in parsed and "impression" in parsed:
                return {
                    "findings": str(parsed.get("findings", "")),
                    "impression": str(parsed.get("impression", "")),
                    "confidence_notes": str(parsed.get("confidence_notes", "Analysis based on provided 2D axial slice.")),
                }
        except json.JSONDecodeError:
            pass

        # Regex search for the outermost {...} block
        match = re.search(r"\{[\s\S]*\}", cleaned)
        if match:
            try:
                parsed = json.loads(match.group(0))
                if isinstance(parsed, dict):
                    return {
                        "findings": str(parsed.get("findings", "")),
                        "impression": str(parsed.get("impression", "")),
                        "confidence_notes": str(parsed.get("confidence_notes", "Analysis based on provided 2D axial slice.")),
                    }
            except json.JSONDecodeError:
                pass

        # Fallback if model returned plain text instead of strict JSON
        logger.warning("LLM response could not be parsed as strict JSON; using unstructured fallback.")
        return {
            "findings": cleaned,
            "impression": "Clinical review required. Automated summary extracted from model response.",
            "confidence_notes": "Model returned unstructured clinical notes.",
        }

    @classmethod
    def _build_openai_payload(cls, image_b64: str) -> Dict[str, Any]:
        """Construct standard OpenAI-compatible multimodal chat completion payload."""
        data_uri = f"data:image/jpeg;base64,{image_b64}"
        return {
            "model": settings.LLM_MODEL_NAME,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": "Analyze this axial CT slice and produce the structured diagnostic JSON."
                        },
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": data_uri,
                                "detail": "high"
                            }
                        }
                    ]
                }
            ],
            "response_format": {"type": "json_object"},
            "temperature": 0.1,
            "max_tokens": 1200,
        }

    @classmethod
    def _build_anthropic_payload(cls, image_b64: str) -> Dict[str, Any]:
        """Construct Anthropic Messages multimodal payload."""
        return {
            "model": settings.LLM_MODEL_NAME,
            "system": SYSTEM_PROMPT,
            "max_tokens": 1200,
            "temperature": 0.1,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "image",
                            "source": {
                                "type": "base64",
                                "media_type": "image/jpeg",
                                "data": image_b64
                            }
                        },
                        {
                            "type": "text",
                            "text": "Analyze this axial CT slice and produce the structured diagnostic JSON."
                        }
                    ]
                }
            ]
        }

    @classmethod
    def _get_mock_analysis(cls) -> Dict[str, str]:
        """
        Default high-fidelity mock response for local testing when no LLM API key is set.
        """
        return {
            "findings": (
                "Bilateral kidneys are visualized in cross-section. "
                "Renal contours demonstrate preserved parenchymal thickness bilaterally. "
                "No gross hydronephrosis or perinephric fat stranding identified on this slice. "
                "In the right mid-to-lower pole, a well-circumscribed, homogenous attenuation focus is noted, "
                "consistent with a benign simple cortical cyst (Bosniak category I). "
                "The contralateral left kidney appears unremarkable without focal hyperdense calculus or mass effect."
            ),
            "impression": (
                "1. Probable uncomplicated right renal cortical cyst. "
                "2. No evidence of acute renal calculi, hydronephrosis, or suspicious solid renal neoplasms on this single slice."
            ),
            "confidence_notes": (
                "Evaluation is limited to a single 2D axial slice. Complete staging and definitive characterization "
                "require multi-phase contrast-enhanced evaluation across the full volumetric DICOM series."
            ),
        }

    @classmethod
    async def analyze_ct_scan(cls, jpeg_bytes: bytes) -> Dict[str, Any]:
        """
        Dispatches the image to the configured LLM with retry, timeout,
        and sanitization. Returns structured clinical fields and processing time.
        """
        start_time = time.perf_counter()

        # Handle Mock mode or missing key
        if settings.LLM_PROVIDER.lower() == "mock" or not settings.LLM_API_KEY:
            logger.info("Executing in mock LLM mode (LLM_API_KEY is unset or provider is 'mock').")
            parsed = cls._get_mock_analysis()
            elapsed_ms = (time.perf_counter() - start_time) * 1000
            return {
                **parsed,
                "disclaimer": settings.MEDICAL_DISCLAIMER,
                "processing_time_ms": round(elapsed_ms, 2)
            }

        image_b64 = base64.b64encode(jpeg_bytes).decode("ascii")

        # Build headers
        headers = {"Content-Type": "application/json"}
        if settings.LLM_AUTH_HEADER_TYPE.lower() == "x-api-key":
            headers["x-api-key"] = settings.LLM_API_KEY
        else:
            headers["Authorization"] = f"Bearer {settings.LLM_API_KEY}"

        # Build payload according to provider
        provider = settings.LLM_PROVIDER.lower()
        if provider == "anthropic":
            headers["anthropic-version"] = "2023-06-01"
            payload = cls._build_anthropic_payload(image_b64)
        else:
            payload = cls._build_openai_payload(image_b64)

        # Robust retry loop with exponential backoff (1s, 2s, 4s...)
        raw_response: str = ""
        last_exception: Exception | None = None

        for attempt in range(1, settings.LLM_MAX_RETRIES + 1):
            try:
                async with httpx.AsyncClient(timeout=settings.LLM_TIMEOUT_SECONDS) as client:
                    logger.info(
                        "Calling LLM provider=%s model=%s (attempt %d/%d)",
                        settings.LLM_PROVIDER,
                        settings.LLM_MODEL_NAME,
                        attempt,
                        settings.LLM_MAX_RETRIES,
                    )
                    resp = await client.post(
                        settings.LLM_API_URL,
                        headers=headers,
                        json=payload
                    )
                    resp.raise_for_status()
                    data = resp.json()

                    if provider == "anthropic":
                        contents = data.get("content", [])
                        raw_response = contents[0].get("text", "") if contents else ""
                    else:
                        choices = data.get("choices", [])
                        if not choices:
                            raise ValueError("No choices returned from LLM provider.")
                        raw_response = choices[0].get("message", {}).get("content", "")
                    break  # Success
            except httpx.TimeoutException as exc:
                last_exception = exc
                logger.warning("LLM timeout on attempt %d: %s", attempt, exc)
                if attempt == settings.LLM_MAX_RETRIES:
                    raise HTTPException(
                        status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                        detail=f"The CT analysis service timed out after {settings.LLM_TIMEOUT_SECONDS}s. Please retry."
                    ) from exc
            except httpx.HTTPStatusError as exc:
                last_exception = exc
                code = exc.response.status_code
                logger.warning("LLM HTTP error %d on attempt %d", code, attempt)
                if attempt == settings.LLM_MAX_RETRIES:
                    if code == 429:
                        raise HTTPException(
                            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                            detail="Upstream AI provider rate limit exceeded. Please wait a moment and retry."
                        ) from exc
                    raise HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail=f"Upstream AI service error (HTTP {code}). Please check API credentials and endpoint."
                    ) from exc
            except Exception as exc:
                last_exception = exc
                logger.warning("LLM unexpected error on attempt %d: %s", attempt, exc)
                if attempt == settings.LLM_MAX_RETRIES:
                    raise HTTPException(
                        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                        detail=f"Failed to communicate with the analysis model: {str(exc)}"
                    ) from exc

            # Sleep before next attempt
            backoff_sec = min(2 ** (attempt - 1), 8)
            await asyncio.sleep(backoff_sec)

        parsed = cls._parse_llm_json(raw_response)
        elapsed_ms = (time.perf_counter() - start_time) * 1000

        return {
            **parsed,
            "disclaimer": settings.MEDICAL_DISCLAIMER,
            "processing_time_ms": round(elapsed_ms, 2)
        }
