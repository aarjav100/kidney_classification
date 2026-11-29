"""
evaluate.py — Run once to generate model_metrics.json

Usage:
    python evaluate.py --dataset PATH_TO_DATASET

Dataset folder structure (one subfolder per class):
    dataset/
        Cyst/       (*.jpg / *.png CT images)
        Normal/
        Stone/
        Tumor/

Output:
    backend/model_metrics.json   (read by GET /metrics in server.py)
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BACKEND_DIR.parent

# Check now.keras first, then fallback to use this model now.keras, then merged
if (PROJECT_DIR / "now.keras").exists():
    MODEL_PATH = PROJECT_DIR / "now.keras"
elif (PROJECT_DIR / "use this model now.keras").exists():
    MODEL_PATH = PROJECT_DIR / "use this model now.keras"
else:
    MODEL_PATH = PROJECT_DIR / "merged_classifier_segmenter.keras"

OUTPUT_PATH = BACKEND_DIR / "model_metrics.json"
CLASS_NAMES = ["Cyst", "Normal", "Stone", "Tumor"]


def _register_custom_objects():
    import keras

    @keras.saving.register_keras_serializable(package="Custom", name="dice_coef")
    @keras.saving.register_keras_serializable(name="dice_coef")
    def dice_coef(y_true, y_pred, smooth=1e-6):
        return 0.0

    @keras.saving.register_keras_serializable(package="Custom", name="iou_metric")
    @keras.saving.register_keras_serializable(name="iou_metric")
    def iou_metric(y_true, y_pred, smooth=1e-6):
        return 0.0

    @keras.saving.register_keras_serializable(package="Custom", name="bce_dice_loss")
    @keras.saving.register_keras_serializable(name="bce_dice_loss")
    def bce_dice_loss(y_true, y_pred):
        return 0.0

    return {
        "bce_dice_loss": bce_dice_loss,
        "dice_coef": dice_coef,
        "iou_metric": iou_metric,
    }


def load_model():
    import keras
    print(f"Loading classifier model from {MODEL_PATH} …")
    custom_objects = _register_custom_objects()
    try:
        with keras.saving.custom_object_scope(custom_objects):
            model = keras.saving.load_model(
                str(MODEL_PATH),
                compile=False,
                custom_objects=custom_objects,
                safe_mode=False,
            )
        print("Model loaded successfully.\n")
        return model
    except Exception as exc:
        err_msg = str(exc)
        if "Could not locate function" in err_msg:
            print(f"FATAL: Could not locate function in {MODEL_PATH}: {err_msg}", file=sys.stderr)
        raise


def preprocess_image(p: Path, model) -> np.ndarray:
    """Preprocess image according to model.input_shape rules."""
    input_shape = getattr(model, "input_shape", None)
    target_h, target_w = 256, 256
    channels = 3
    if input_shape is not None and len(input_shape) == 4:
        h = input_shape[1]
        w = input_shape[2]
        c = input_shape[3]
        if h is not None and w is not None:
            target_h, target_w = int(h), int(w)
        if c is not None:
            channels = int(c)

    img = Image.open(p)
    if channels == 1:
        img = img.convert("L")
    else:
        img = img.convert("RGB")
    resized = img.resize((target_w, target_h), Image.LANCZOS)
    arr = np.array(resized, dtype=np.float32) / 255.0
    if channels == 1 and arr.ndim == 2:
        arr = np.expand_dims(arr, axis=-1)
    return arr


def predict_batch(model, paths: list[Path]) -> list[int]:
    """Return predicted class indices for a list of image paths."""
    batch = [preprocess_image(p, model) for p in paths]
    inp = np.stack(batch, axis=0)
    outputs = model.predict(inp, verbose=0)
    if isinstance(outputs, (list, tuple)):
        cls_out = outputs[0]
    else:
        cls_out = outputs
    return cls_out.argmax(axis=1).tolist()


def compute_metrics(y_true: list[int], y_pred: list[int]):
    """Compute confusion matrix, per-class precision/recall/F1, and overall accuracy."""
    n = len(CLASS_NAMES)
    cm = [[0] * n for _ in range(n)]
    for t, p in zip(y_true, y_pred):
        cm[t][p] += 1

    overall_correct = sum(cm[i][i] for i in range(n))
    overall_total = sum(sum(row) for row in cm)
    accuracy = overall_correct / overall_total if overall_total else 0.0

    per_class = {}
    for i, cls in enumerate(CLASS_NAMES):
        tp = cm[i][i]
        fp = sum(cm[j][i] for j in range(n)) - tp
        fn = sum(cm[i]) - tp
        precision = tp / (tp + fp) if (tp + fp) else 0.0
        recall    = tp / (tp + fn) if (tp + fn) else 0.0
        f1 = 2 * precision * recall / (precision + recall) if (precision + recall) else 0.0
        per_class[cls] = {
            "precision": round(precision, 4),
            "recall":    round(recall,    4),
            "f1":        round(f1,        4),
            "support":   sum(cm[i]),
        }

    macro_f1 = sum(v["f1"] for v in per_class.values()) / n

    return {
        "accuracy":     round(accuracy, 4),
        "macro_f1":     round(macro_f1, 4),
        "confusion_matrix": cm,
        "classes":      CLASS_NAMES,
        "per_class":    per_class,
        "total_samples": overall_total,
    }


def main():
    ap = argparse.ArgumentParser(description="Evaluate merged_classifier_segmenter.keras on a test dataset.")
    ap.add_argument("--dataset", required=True, help="Path to dataset root (contains Cyst/ Normal/ Stone/ Tumor/)")
    ap.add_argument("--batch-size", type=int, default=16)
    args = ap.parse_args()

    dataset_dir = Path(args.dataset).resolve()
    if not dataset_dir.is_dir():
        sys.exit(f"Dataset directory not found: {dataset_dir}")

    print(f"Dataset : {dataset_dir}")
    print(f"Classes : {CLASS_NAMES}\n")

    model = load_model()

    # Collect all samples
    all_paths: list[Path] = []
    all_labels: list[int] = []
    for path, label in iter_dataset(dataset_dir):
        all_paths.append(path)
        all_labels.append(label)

    print(f"\nTotal samples : {len(all_paths)}")
    print("Running inference …\n")

    # Batch inference
    all_preds: list[int] = []
    bs = args.batch_size
    for start in range(0, len(all_paths), bs):
        batch_paths = all_paths[start : start + bs]
        batch_preds = predict_batch(model, batch_paths)
        all_preds.extend(batch_preds)
        done = min(start + bs, len(all_paths))
        print(f"  {done}/{len(all_paths)}", end="\r", flush=True)

    print()

    metrics = compute_metrics(all_labels, all_preds)

    # Pretty-print
    print(f"\nAccuracy  : {metrics['accuracy'] * 100:.2f}%")
    print(f"Macro F1  : {metrics['macro_f1'] * 100:.2f}%")
    print("\nPer-class metrics:")
    for cls, m in metrics["per_class"].items():
        print(f"  {cls:8s}  P={m['precision']:.3f}  R={m['recall']:.3f}  F1={m['f1']:.3f}  n={m['support']}")

    print("\nConfusion matrix (rows=true, cols=predicted):")
    header = "         " + "  ".join(f"{c:8s}" for c in CLASS_NAMES)
    print(header)
    for i, cls in enumerate(CLASS_NAMES):
        row_str = "  ".join(f"{metrics['confusion_matrix'][i][j]:8d}" for j in range(len(CLASS_NAMES)))
        print(f"  {cls:8s}  {row_str}")

    OUTPUT_PATH.write_text(json.dumps(metrics, indent=2))
    print(f"\nSaved to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()

