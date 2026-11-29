import sys
from pathlib import Path
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(BACKEND_DIR))

from app.main import app

DATASET_ROOT = Path(r"F:\NLP model\archive\CT-KIDNEY-DATASET-Normal-Cyst-Tumor-Stone\CT-KIDNEY-DATASET-Normal-Cyst-Tumor-Stone")

TEST_IMAGES = {
    "Cyst": DATASET_ROOT / "Cyst" / "Cyst- (1).jpg",
    "Normal": DATASET_ROOT / "Normal" / "Normal- (1).jpg",
    "Stone": DATASET_ROOT / "Stone" / "Stone- (1).jpg",
    "Tumor": DATASET_ROOT / "Tumor" / "Tumor- (1).jpg",
}

def main():
    with TestClient(app) as client:
        # 1. Test /health
        health_resp = client.get("/health")
        print(f"GET /health status: {health_resp.status_code}")
        print("Health response:", health_resp.json())

        # 2. Test /predict on all 4 classes
        for cname, path in TEST_IMAGES.items():
            if not path.exists():
                print(f"Skipping {cname}, not found")
                continue
            with open(path, "rb") as f:
                resp = client.post(
                    "/predict",
                    files={"file": (path.name, f, "image/jpeg")},
                    headers={"x-api-key": "97632d7cb306a7938b2acdfb69d1bd8de186f4a496841095ba78bddb94e20729"}
                )
            print(f"\n--- /predict for {cname} ({path.name}) ---")
            print("Status code:", resp.status_code)
            if resp.status_code == 200:
                data = resp.json()
                print("Label (predicted_class):", data.get("predicted_class"))
                print("Top class             :", data.get("top_class"))
                print("Confidence            :", data.get("confidence"))
                print("Uncertain             :", data.get("uncertain"))
                print("Probabilities         :", data.get("probabilities"))
                print("Tensor Stats          :", data.get("tensor_stats"))
                print("Mask Coverage %       :", data.get("mask_coverage_percent"))
                print("Mask PNG present      :", bool(data.get("mask_png")))
                print("Overlay PNG present   :", bool(data.get("overlay_png")))
            else:
                print("Error body:", resp.text)

if __name__ == "__main__":
    main()
