import os
import sys
from pathlib import Path
from PIL import Image

BACKEND_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(BACKEND_DIR))

from app.services.keras_service import KerasService

DATASET_CANDIDATES = [
    Path(r"F:\NLP model\archive\CT-KIDNEY-DATASET-Normal-Cyst-Tumor-Stone\CT-KIDNEY-DATASET-Normal-Cyst-Tumor-Stone"),
    BACKEND_DIR.parent / "dataset",
    BACKEND_DIR / "dataset",
]

DATASET_ROOT = next((p for p in DATASET_CANDIDATES if p.exists()), DATASET_CANDIDATES[0])

TEST_IMAGES = {
    "Cyst": DATASET_ROOT / "Cyst" / "Cyst- (1).jpg",
    "Normal": DATASET_ROOT / "Normal" / "Normal- (1).jpg",
    "Stone": DATASET_ROOT / "Stone" / "Stone- (1).jpg",
    "Tumor": DATASET_ROOT / "Tumor" / "Tumor- (1).jpg",
}

def main():
    print("=" * 70)
    print("Initializing KerasService with renal_classifier...")
    print("=" * 70)
    KerasService.load_model()
    print("Service initialized. Segmenter loaded:", KerasService._segmenter_model is not None)
    print("-" * 70)

    results = {}
    for true_class, img_path in TEST_IMAGES.items():
        if not img_path.exists():
            print(f"[MISSING] {true_class} image not found at {img_path}")
            continue

        img = Image.open(img_path)
        pred = KerasService.run_inference(img)
        results[true_class] = pred

        print(f"\n[TEST CASE: TRUE CLASS = {true_class.upper()}]")
        print(f"Image File      : {img_path.name}")
        print(f"Label / Display : {pred['label']}")
        print(f"Top Class       : {pred['top_class']}")
        print(f"Confidence      : {pred['confidence'] * 100:.2f}%")
        print(f"Uncertain Flag  : {pred['uncertain']}")
        print(f"Tensor Stats    : min={pred['tensor_stats'].get('min')}, max={pred['tensor_stats'].get('max')}, mean={pred['tensor_stats'].get('mean'):.2f}")
        print("Probabilities   :")
        for cls_name, prob in pred["probabilities"].items():
            print(f"  - {cls_name:8s}: {prob * 100:6.2f}%")

    print("\n" + "=" * 70)
    print("Verification complete.")
    print("=" * 70)

if __name__ == "__main__":
    main()
