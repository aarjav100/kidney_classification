"""
Image Validation & Preprocessing Service
- Magic-byte detection (content-based, not extension-based)
- DICOM (.dcm) windowing and normalization to JPEG/PNG
- In-memory processing (zero persistence for patient privacy & HIPAA compliance)
"""

from __future__ import annotations

import io
import logging
from typing import Tuple
from fastapi import HTTPException, status
from PIL import Image

logger = logging.getLogger("renalscan.image_service")


class ImageService:
    # Magic signatures
    PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
    JPEG_MAGIC = b"\xff\xd8\xff"
    DICOM_MAGIC = b"DICM"  # At offset 128

    @classmethod
    def detect_mime_type(cls, data: bytes) -> str:
        """
        Identify file format strictly by magic bytes rather than user-supplied extensions.
        """
        if len(data) < 12:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded file is too small to be a valid CT scan image."
            )

        if data.startswith(cls.PNG_MAGIC):
            return "image/png"
        elif data.startswith(cls.JPEG_MAGIC):
            return "image/jpeg"
        elif len(data) >= 132 and data[128:132] == cls.DICOM_MAGIC:
            return "application/dicom"

        # Check for headerless DICOM (some legacy scanners omit the 128-byte preamble)
        # Group 0x0008 or 0x0002 tags near the start
        if data[:2] in (b"\x08\x00", b"\x02\x00"):
            return "application/dicom"

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "Unsupported file format. Please upload a valid PNG, JPEG, "
                "or DICOM (.dcm) computed tomography slice."
            )
        )

    @classmethod
    def process_dicom(cls, data: bytes) -> Image.Image:
        """
        Convert a DICOM file in-memory to an 8-bit RGB PIL Image
        using standard abdominal CT Hounsfield windowing (L: 40, W: 400).
        """
        try:
            import pydicom
            import numpy as np
        except ImportError:
            logger.error("pydicom or numpy is not installed on the system.")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="DICOM processing dependency (pydicom) is not installed on the backend."
            )

        try:
            ds = pydicom.dcmread(io.BytesIO(data), force=True)
            if not hasattr(ds, "pixel_array"):
                raise ValueError("DICOM file does not contain pixel data.")

            pixels = ds.pixel_array.astype(np.float32)

            # Apply Rescale Slope & Intercept if present (converts raw values to Hounsfield Units)
            slope = getattr(ds, "RescaleSlope", 1.0)
            intercept = getattr(ds, "RescaleIntercept", 0.0)
            pixels = pixels * float(slope) + float(intercept)

            # Standard Abdomen CT Window (Level 40, Width 400) or file's own window
            window_center = getattr(ds, "WindowCenter", 40)
            window_width = getattr(ds, "WindowWidth", 400)

            # Handle multi-value window tags
            if isinstance(window_center, (list, pydicom.multival.MultiValue)):
                window_center = window_center[0]
            if isinstance(window_width, (list, pydicom.multival.MultiValue)):
                window_width = window_width[0]

            window_center = float(window_center)
            window_width = float(window_width)

            # Windowing clamp
            val_min = window_center - (window_width / 2.0)
            val_max = window_center + (window_width / 2.0)
            clipped = np.clip(pixels, val_min, val_max)

            # Normalize to 0 - 255
            normalized = ((clipped - val_min) / (val_max - val_min) * 255.0).astype(np.uint8)

            # Convert to PIL RGB image
            pil_img = Image.fromarray(normalized).convert("RGB")
            return pil_img

        except Exception as exc:
            logger.error("Failed to decode DICOM file: %s", exc)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unable to parse DICOM slice: {str(exc)}"
            )

    @classmethod
    def validate_and_preprocess(cls, data: bytes, max_bytes: int) -> Tuple[Image.Image, str, bytes]:
        """
        Validates content size and magic bytes, preprocesses the image,
        and returns:
          - PIL.Image object
          - detected MIME type
          - normalized JPEG bytes suitable for vision LLM transmission
        """
        if len(data) > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File size exceeds maximum allowed limit of {max_bytes // (1024 * 1024)} MB."
            )

        mime = cls.detect_mime_type(data)

        if mime == "application/dicom":
            pil_image = cls.process_dicom(data)
        else:
            try:
                pil_image = Image.open(io.BytesIO(data))
                pil_image.verify()  # Verify integrity
                # Reopen for operations (verify() closes/invalidates the stream)
                pil_image = Image.open(io.BytesIO(data)).convert("RGB")
            except Exception as exc:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Corrupted or invalid image data: {str(exc)}"
                )

        # Standardize to normalized JPEG bytes for multimodal LLM consumption
        buffer = io.BytesIO()
        pil_image.save(buffer, format="JPEG", quality=92, optimize=True)
        jpeg_bytes = buffer.getvalue()

        return pil_image, mime, jpeg_bytes
