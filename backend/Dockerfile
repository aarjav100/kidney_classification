# =============================================================================
# Multi-stage production Dockerfile for RenalScan CT Analysis Backend
# =============================================================================

FROM python:3.12-slim AS base

# Prevent Python from writing .pyc files and force unbuffered logging
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8000

# Install security updates and system dependencies required for image/DICOM processing
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

# Create non-root application user for container security
RUN useradd -m -u 1000 appuser

WORKDIR /app

# Copy dependency definitions and install wheels
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Copy source code and application assets
COPY app/ ./app/
COPY models/ ./models/
COPY renal_classifier.py server.py evaluate.py generate_api_key.py model_metrics.json* ./

# Change ownership to non-root user
RUN chown -R appuser:appuser /app

USER appuser

# Expose HTTP port
EXPOSE 8000

# Container healthcheck
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD sh -c 'curl -f http://localhost:${PORT:-8000}/health || exit 1'

# Production server execution (single worker to keep TensorFlow/Keras RAM usage low)
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]

