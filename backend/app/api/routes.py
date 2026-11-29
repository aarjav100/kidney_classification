"""
API Endpoints:
- POST /api/analyze (Multimodal LLM clinical analysis of CT scans)
- GET /health (Health & readiness check)
- POST /predict (Keras classification & segmentation)
- GET /metrics (Pre-calculated confusion matrix & accuracy)
"""

from __future__ import annotations

import json
import logging
import time
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, Depends, HTTPException, status
from fastapi.responses import JSONResponse

from app.config import settings
from app.schemas.analysis import AnalysisResponse, HealthResponse
from app.services.image_service import ImageService
from app.services.llm_service import LLMService
from app.services.keras_service import KerasService
from app.api.deps import verify_api_key, check_rate_limit, limiter, HAS_SLOWAPI

router = APIRouter()
logger = logging.getLogger("renalscan.routes")

APP_START_TIME = time.time()
METRICS_PATH = Path(__file__).resolve().parent.parent.parent / "model_metrics.json"


# ---------------------------------------------------------------------------
# Health Check Endpoint
# ---------------------------------------------------------------------------
@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Health & Readiness Probe",
    tags=["System"],
)
async def health_check() -> HealthResponse:
    uptime = time.time() - APP_START_TIME
    llm_ready = bool(settings.LLM_API_KEY) or (settings.LLM_PROVIDER.lower() == "mock")
    return HealthResponse(
        status="ok",
        version=settings.APP_VERSION,
        uptime_seconds=round(uptime, 2),
        llm_configured=llm_ready,
        keras_model_loaded=KerasService.is_loaded(),
    )


# ---------------------------------------------------------------------------
# Primary CT Scan Analysis Endpoint (LLM-Powered)
# ---------------------------------------------------------------------------
@router.post(
    "/api/analyze",
    response_model=AnalysisResponse,
    summary="Analyze CT Scan Slice via Vision LLM",
    tags=["Clinical Analysis"],
    dependencies=[Depends(verify_api_key), Depends(check_rate_limit)],
)
async def analyze_ct_scan(
    file: UploadFile = File(..., description="CT scan file (PNG, JPG, or DICOM .dcm max 10MB)"),
) -> AnalysisResponse:
    """
    Production-ready CT scan analysis pipeline:
    1. Read and validate raw upload in-memory (max 10MB).
    2. Inspect magic bytes to verify PNG, JPG, or DICOM structure.
    3. Normalize and window DICOM slices if applicable.
    4. Call the configured multimodal LLM with retry, backoff, and JSON parsing.
    5. Return structured diagnostic findings with mandatory medical disclaimer.
    """
    logger.info("Processing /api/analyze request for filename: %s", file.filename)

    # Read binary stream
    try:
        data = await file.read()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to read uploaded file: {str(exc)}"
        )

    if not data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty."
        )

    # 1. Content validation & in-memory conversion (zero disk persistence)
    pil_img, detected_mime, normalized_jpeg_bytes = ImageService.validate_and_preprocess(
        data=data,
        max_bytes=settings.MAX_UPLOAD_SIZE_BYTES
    )

    # 2. Vision LLM inference
    result = await LLMService.analyze_ct_scan(normalized_jpeg_bytes)

    return AnalysisResponse(
        findings=result["findings"],
        impression=result["impression"],
        confidence_notes=result["confidence_notes"],
        disclaimer=result["disclaimer"],
        file_type_detected=detected_mime,
        processing_time_ms=result["processing_time_ms"],
    )


# ---------------------------------------------------------------------------
# Existing Keras Classification & Segmentation Endpoint
# ---------------------------------------------------------------------------
@router.post(
    "/predict",
    summary="Keras Model Prediction (Classification & U-Net Segmentation)",
    tags=["Keras Model"],
    dependencies=[Depends(verify_api_key), Depends(check_rate_limit)],
)
async def predict_keras(
    file: UploadFile = File(...),
) -> JSONResponse:
    """
    Inference endpoint using local merged_classifier_segmenter.keras model.
    """
    if not KerasService.is_loaded():
        reason = KerasService.get_load_error()
        detail = (
            f"Keras model is not loaded on this backend instance: {reason}"
            if reason
            else "Keras model is not loaded on this backend instance."
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=detail,
        )

    data = await file.read()
    if not data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Empty file uploaded.")

    pil_img, _, _ = ImageService.validate_and_preprocess(
        data=data,
        max_bytes=settings.MAX_UPLOAD_SIZE_BYTES
    )

    try:
        result = KerasService.run_inference(pil_img)
        return JSONResponse(result)
    except Exception as exc:
        logger.exception("Keras inference failure: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Inference error: {str(exc)}"
        )


# ---------------------------------------------------------------------------
# Precomputed Confusion Matrix & Metrics Endpoint
# ---------------------------------------------------------------------------
@router.get(
    "/metrics",
    summary="Model Confusion Matrix and Benchmark Metrics",
    tags=["Keras Model"],
    dependencies=[Depends(verify_api_key)],
)
async def get_metrics() -> JSONResponse:
    if not METRICS_PATH.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="model_metrics.json not found. Run backend/evaluate.py to compute metrics."
        )
    try:
        data = json.loads(METRICS_PATH.read_text(encoding="utf-8"))
        return JSONResponse(data)
    except Exception as exc:
        logger.exception("Failed reading metrics file: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to load model metrics."
        )

