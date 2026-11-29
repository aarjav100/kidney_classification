# RenalScan - AI-Powered Kidney CT Scan Analysis Platform

RenalScan is a full-stack clinical CT scan classification and segmentation platform. It analyzes abdominal CT slices, detects pathologies (Cyst, Normal, Stone, Tumor), calculates calibrated probabilities with clinician uncertainty gating, highlights lesion regions via UNet segmentation overlays, and displays comprehensive performance metrics and confusion matrices.

---

## 📁 Project Architecture

```
ct scan/
├── frontend/                     # React + TanStack Start Frontend
│   ├── src/
│   │   ├── features/analysis/    # Analysis pipeline, models, and Confusion Matrix UI
│   │   ├── routes/               # TanStack File Routes (index.tsx)
│   │   ├── shared/               # Shared components, hooks, config
│   │   └── test/                 # Vitest test suites (33 tests)
│   ├── public/                   # Static images, assets, icons
│   ├── package.json              # Frontend scripts & dependencies
│   ├── vite.config.ts            # Vite configuration
│   └── .env                      # Frontend environment variables (VITE_API_URL, etc.)
│
├── backend/                      # FastAPI + TensorFlow Backend
│   ├── app/                      # API endpoints, middleware, schemas, services
│   ├── models/                   # Active and rollback Keras models
│   │   ├── yeh hai jo hai ab aage dekte hai.keras  # Active ensemble classifier (B0 + V2-S)
│   │   ├── yeh wala try karo ab.keras            # Prior calibrated classifier
│   │   ├── renal_classifier_final.keras         # Fallback classifier
│   │   ├── merged_classifier_segmenter.keras    # UNet lesion segmenter
│   │   └── renal_calibration.json               # Temperature calibration (T=1.000)
│   ├── server.py                 # FastAPI application runner
│   ├── renal_classifier.py       # Inference engine & uncertainty gating
│   ├── test_classes.py           # Verification script across CT classes
│   ├── requirements.txt          # Python dependencies
│   └── .env                      # Backend configuration (MODEL_PATH, API keys)
│
└── README.md
```

---

## 🚀 Getting Started

### 1. Start the Backend API (FastAPI)

```bash
cd backend
python -m pip install -r requirements.txt
python server.py
```
- API will be accessible at `http://localhost:8000`.
- API documentation available at `http://localhost:8000/docs`.

### 2. Start the Frontend (Vite + React)

```bash
cd frontend
pnpm install
pnpm dev
```
- Frontend application will open at `http://localhost:8080`.

---

## 🧪 Testing & Verification

### Run Frontend Tests
```bash
cd frontend
pnpm test
```
- Runs Vitest across 7 test suites (33 passing unit & integration tests).

### Run Backend Inference Verification
```bash
python backend/test_classes.py
```
- Validates model inference across all 4 CT classes (Cyst, Normal, Stone, Tumor).

---

## 📊 Model Information

- **Active Model**: `backend/models/yeh hai jo hai ab aage dekte hai.keras` (Ensemble of EfficientNet-B0 and EfficientNetV2-S)
- **Classes**: `Cyst`, `Normal`, `Stone`, `Tumor`
- **Test Accuracy**: 86.74% (1,749 clean CT test cohort)
- **Calibration**: Temperature scaling with $T = 1.000$ (Ensemble calibrated average)
- **Uncertainty Rule**: Confidence $< 60\%$ or Margin $< 20\%$ triggers clinician review flag.
