# RenalScan – Production CT Scan Analysis Backend

A production-ready, asynchronous clinical CT scan analysis API built with **FastAPI**, **Pydantic v2**, and **Multimodal Vision LLMs** (OpenAI, Anthropic, OpenRouter, Ollama, or local vLLM).

---

## 🏗️ Architecture & Pipeline

```
[ Frontend / Client ]
         │
         │  1. Upload CT Slice (PNG, JPG, or DICOM .dcm ≤ 10MB)
         ▼
[ POST /api/analyze ]
         │
         ├──► 2. Magic-Byte Validation (rejection of forged or non-medical files)
         ├──► 3. In-Memory DICOM Windowing & Rescaling (HU normalization, zero disk write)
         ├──► 4. Resilient Vision LLM Client (Exponential backoff retry, timeout, fallback)
         │
         ▼
[ Structured JSON Response ]
  • findings
  • impression
  • confidence_notes
  • disclaimer (Mandatory medical non-diagnosis disclosure)
```

---

## 📁 Folder Structure

```
backend/
├── app/
│   ├── __init__.py
│   ├── main.py                     # FastAPI application, CORS, safe logging, rate limiter
│   ├── config.py                   # Pydantic Settings & environment variable validation
│   ├── api/
│   │   ├── __init__.py
│   │   ├── routes.py               # POST /api/analyze, GET /health, POST /predict, GET /metrics
│   │   └── deps.py                 # Rate limiting & x-api-key authentication dependencies
│   ├── schemas/
│   │   ├── __init__.py
│   │   └── analysis.py             # Pydantic request & response models
│   └── services/
│       ├── __init__.py
│       ├── image_service.py        # Magic-byte detection, DICOM parsing & windowing, in-memory processing
│       ├── llm_service.py          # Multimodal LLM caller with retry, timeout, and JSON extraction
│       └── keras_service.py        # Keras classifier & segmentation model runner
├── server.py                       # Application entrypoint
├── evaluate.py                     # Script to evaluate Keras model metrics
├── generate_api_key.py             # Cryptographic client key generator
├── requirements.txt                # Python dependencies
├── .env.example                    # Environment template with provider options
├── Dockerfile                      # Production container definition
└── README.md                       # Documentation & API contract
```

---

## ⚡ Quickstart

### 1. Create Virtual Environment & Install Dependencies
```bash
cd backend
python -m venv venv

# Windows
.\venv\Scripts\activate

# macOS / Linux
source venv/bin/activate

pip install -r requirements.txt
# (On Windows, use: python -m pip install -r requirements.txt)
```

### 2. Configure Environment (.env)
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Edit `.env` to configure your LLM provider:
```ini
LLM_PROVIDER=openai
LLM_API_KEY=sk-proj-your-key-here
LLM_MODEL_NAME=gpt-4o
LLM_API_URL=https://api.openai.com/v1/chat/completions
```
> **Tip for local testing:** If `LLM_API_KEY` is left blank or `LLM_PROVIDER=mock`, the API returns clinical mock results without making external API calls.

### 3. Run the Backend
```bash
python server.py
# Or with auto-reload:
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
Interactive Swagger API documentation is available at: **http://localhost:8000/docs**

---

## 🐳 Running with Docker

```bash
# Build Docker image
docker build -t renalscan-backend .

# Run container
docker run -d -p 8000:8000 --env-file .env --name renalscan-api renalscan-backend

# Check container health
curl http://localhost:8000/health
```

---

## 🧪 Testing the API

### Example 1: `curl` Upload (PNG / JPG / DICOM)

```bash
curl -X POST "http://localhost:8000/api/analyze" \
  -H "accept: application/json" \
  -F "file=@/path/to/kidney_scan.dcm"
```

If `REQUIRE_CLIENT_API_KEY=true` is enabled:
```bash
curl -X POST "http://localhost:8000/api/analyze" \
  -H "x-api-key: YOUR_CLIENT_API_KEY" \
  -F "file=@kidney_scan.png"
```

### Example 2: Frontend `fetch` Call (TypeScript / React)

```typescript
interface AnalysisResponse {
  findings: string;
  impression: string;
  confidence_notes: string;
  disclaimer: string;
  file_type_detected: string;
  processing_time_ms: number;
}

export async function analyzeCTScan(
  file: File,
  signal?: AbortSignal
): Promise<AnalysisResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("http://localhost:8000/api/analyze", {
    method: "POST",
    body: formData,
    signal,
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    throw new Error(
      errorBody?.error?.message || `Analysis failed with status ${response.status}`
    );
  }

  return (await response.json()) as AnalysisResponse;
}
```

---

## 📋 API Response Contract

```json
{
  "findings": "Bilateral kidneys are visualized in cross-section with preserved parenchymal thickness. In the right mid-pole, a well-circumscribed, homogenous low-attenuation lesion measuring approximately 2.1 cm is identified, characteristic of a simple cortical cyst. No dense calculi, hydronephrosis, or suspicious infiltrative solid masses are detected.",
  "impression": "1. Uncomplicated right renal cortical cyst (Bosniak category I).\n2. No nephrolithiasis, hydronephrosis, or evidence of malignancy on this slice.",
  "confidence_notes": "Single axial slice evaluation. Multi-phase contrast study recommended if solid components or septations are clinically suspected.",
  "disclaimer": "This AI analysis is provided for educational and clinical research support only. It does not constitute a diagnostic radiologist review or clinical medical advice. All findings must be independently correlated by a qualified healthcare professional against the complete DICOM series and patient clinical history.",
  "file_type_detected": "application/dicom",
  "processing_time_ms": 1420.5
}
```

---

## 🔒 Security & Privacy Measures

1. **Zero Disk Storage (HIPAA-safe):** Images and DICOM files are parsed strictly in RAM buffers (`io.BytesIO`). No patient scans or PHI ever touch unencrypted physical disk storage.
2. **Sanitized Logging:** The request logging middleware logs HTTP verb, path, response code, and latency. Image binary bytes, base64 strings, and patient identifiers are never written to server logs.
3. **Magic-Byte Verification:** File headers are validated against exact binary signatures (`\x89PNG\r\n\x1a\n`, `\xff\xd8\xff`, `DICM` at byte 128) preventing malicious file upload spoofing.
4. **Rate Limiting:** IP-based request throttling prevents denial-of-service and protects upstream LLM quotas.

