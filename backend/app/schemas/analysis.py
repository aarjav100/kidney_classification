from pydantic import BaseModel, Field
from typing import Dict, Optional, Any, List


class AnalysisResponse(BaseModel):
    findings: str = Field(
        ...,
        description="Detailed anatomical observations and abnormalities identified in the CT scan."
    )
    impression: str = Field(
        ...,
        description="Concise diagnostic synthesis and critical clinical impressions."
    )
    confidence_notes: str = Field(
        ...,
        description="Notes regarding imaging quality, slice view, anatomical coverage, or differential diagnoses."
    )
    disclaimer: str = Field(
        ...,
        description="Mandatory medical non-diagnostic disclaimer."
    )
    file_type_detected: str = Field(
        ...,
        description="Verified image format (e.g. image/png, image/jpeg, application/dicom)."
    )
    processing_time_ms: float = Field(
        ...,
        description="Total end-to-end processing and inference latency in milliseconds."
    )


class HealthResponse(BaseModel):
    status: str = Field(default="ok")
    version: str
    uptime_seconds: float
    llm_configured: bool
    keras_model_loaded: bool


class ErrorDetail(BaseModel):
    code: str
    message: str
    details: Optional[Any] = None


class ErrorResponse(BaseModel):
    error: ErrorDetail

