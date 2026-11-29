"""
renal_classifier.py - Standalone inference module for RenalScan CT classifier.
Loads active classifier (default: yeh hai jo hai ab aage dekte hai.keras, fallback: yeh wala try karo ab.keras).
Supports dynamic rollback via MODEL_PATH environment variable.
Expects raw 0-255 RGB pixel inputs (model contains internal Resizing, Rescaling, and Normalization).
"""

import importlib
import importlib.util
import io
import json
import logging
import os
from pathlib import Path
from typing import Any, Dict, Union

CURRENT_DIR = Path(__file__).resolve().parent
os.environ.setdefault("KERAS_HOME", str(CURRENT_DIR.parent / ".keras"))

import numpy as np
from PIL import Image
from scipy.special import softmax

logger = logging.getLogger("renalscan.renal_classifier")

MODELS_DIR = CURRENT_DIR / "models"
CALIB_PATH = MODELS_DIR / "renal_calibration.json"

_MODEL = None
_CONFIG = None
_ACTIVE_MODEL_PATH = None


def resolve_model_path() -> Path:
    """
    Resolves the active model path:
    1. Checks MODEL_PATH environment variable (for dynamic rollback/testing)
    2. Prioritizes 'yeh hai jo hai ab aage dekte hai.keras' (Ensemble classifier)
    3. Falls back to 'yeh wala try karo ab.keras'
    4. Falls back to 'renal_classifier_final.keras'
    """
    env_path = os.getenv("MODEL_PATH")
    if env_path:
        p = Path(env_path)
        if p.exists():
            return p
        # Check relative to backend/
        p_rel = CURRENT_DIR / env_path
        if p_rel.exists():
            return p_rel

    candidates = [
        MODELS_DIR / "yeh hai jo hai ab aage dekte hai.keras",
        CURRENT_DIR.parent / "yeh hai jo hai ab aage dekte hai.keras",
        MODELS_DIR / "yeh wala try karo ab.keras",
        CURRENT_DIR.parent / "yeh wala try karo ab.keras",
        MODELS_DIR / "renal_classifier_final.keras",
        CURRENT_DIR.parent / "renal_classifier_final.keras",
    ]

    for c in candidates:
        if c.exists():
            return c

    return MODELS_DIR / "yeh hai jo hai ab aage dekte hai.keras"


MODEL_PATH = resolve_model_path()


def load_config() -> Dict[str, Any]:
    global _CONFIG
    if _CONFIG is not None:
        return _CONFIG

    default_config = {
        "temperature": 1.0,  # yeh wala try karo ab.keras outputs well-calibrated probabilities directly
        "classes": ["Cyst", "Normal", "Stone", "Tumor"],
        "img_size": [224, 224],
        "channels": 3,
        "preprocessing": "none",
        "min_conf": 0.60,
        "min_margin": 0.20,
    }

    if CALIB_PATH.exists():
        try:
            with open(CALIB_PATH, "r", encoding="utf-8") as f:
                loaded = json.load(f)
                default_config.update(loaded)
            logger.info("Loaded renal calibration from %s: T=%.3f", CALIB_PATH, default_config["temperature"])
        except Exception as e:
            logger.warning("Could not read %s, using defaults: %s", CALIB_PATH, e)
    else:
        logger.warning("Calibration file %s not found, using defaults", CALIB_PATH)

    _CONFIG = default_config
    return _CONFIG


def _import_keras():
    """
    Lazily import Keras 3 with automatic backend fallback.
    Avoids crashing module import when TensorFlow DLLs are unavailable or blocked
    by Windows Application Control, and falls back to torch/jax if installed.
    """
    explicit_backend = os.getenv("KERAS_BACKEND")
    if explicit_backend:
        return importlib.import_module("keras")

    try:
        importlib.import_module("tensorflow")
        os.environ.setdefault("KERAS_BACKEND", "tensorflow")
        return importlib.import_module("keras")
    except (ImportError, OSError) as tf_exc:
        for fallback_backend in ("torch", "jax"):
            if importlib.util.find_spec(fallback_backend) is not None:
                try:
                    importlib.import_module(fallback_backend)
                    os.environ["KERAS_BACKEND"] = fallback_backend
                    logger.warning(
                        "TensorFlow unavailable (%s); falling back to KERAS_BACKEND=%s.",
                        tf_exc,
                        fallback_backend,
                    )
                    return importlib.import_module("keras")
                except (ImportError, OSError):
                    continue
        raise RuntimeError(
            f"TensorFlow failed to load ({tf_exc}). "
            "If Windows Application Control is blocking TensorFlow DLLs, run the backend in Docker "
            "or install PyTorch (`pip install torch`) and set KERAS_BACKEND=torch."
        ) from tf_exc


def load_model():
    global _MODEL, _ACTIVE_MODEL_PATH
    if _MODEL is not None:
        return _MODEL

    model_path = resolve_model_path()
    if not model_path.exists():
        raise FileNotFoundError(f"Model file not found at {model_path}")

    keras = _import_keras()
    logger.info("Loading active classifier model from %s (backend=%s)...", model_path, os.getenv("KERAS_BACKEND", "default"))
    # compile=False avoids needing custom losses/metrics
    _MODEL = keras.models.load_model(str(model_path), compile=False)
    _ACTIVE_MODEL_PATH = str(model_path)
    logger.info(
        "Active classifier loaded successfully from %s. Input: %s, Output: %s",
        model_path.name, _MODEL.input_shape, _MODEL.output_shape
    )
    return _MODEL


def _to_pil_image(image_input: Union[str, Path, bytes, io.BytesIO, Image.Image]) -> Image.Image:
    if isinstance(image_input, Image.Image):
        return image_input
    if isinstance(image_input, (str, Path)):
        return Image.open(str(image_input))
    if isinstance(image_input, bytes):
        return Image.open(io.BytesIO(image_input))
    if hasattr(image_input, "read"):
        content = image_input.read()
        if isinstance(content, str):
            content = content.encode("utf-8")
        return Image.open(io.BytesIO(content))
    raise ValueError(f"Unsupported image input type: {type(image_input)}")


def predict(image_input: Union[str, Path, bytes, io.BytesIO, Image.Image]) -> Dict[str, Any]:
    """
    Run inference on a single CT scan image.
    Args:
        image_input: Path, bytes, file object, or PIL Image.
    Returns:
        Dict with keys:
            - label: str (either the class name or 'Uncertain - needs clinician review')
            - top_class: str (the class with highest probability)
            - confidence: float (0.0 to 1.0)
            - probabilities: Dict[str, float] (Cyst, Normal, Stone, Tumor probabilities 0.0 to 1.0)
            - uncertain: bool (True if uncertainty rule triggered)
            - tensor_stats: Dict[str, float] (min, max, mean of raw input tensor)
    """
    config = load_config()
    model = load_model()

    pil_img = _to_pil_image(image_input)
    # Convert strictly to RGB
    rgb_img = pil_img.convert("RGB")

    # Determine target resolution: model.input_shape takes precedence, then config["img_size"], then default (224, 224)
    target_wh = (224, 224)
    if hasattr(model, "input_shape") and model.input_shape and len(model.input_shape) == 4:
        h, w = model.input_shape[1], model.input_shape[2]
        if h is not None and w is not None:
            target_wh = (int(w), int(h))
    elif "img_size" in config:
        cfg_size = config["img_size"]
        if isinstance(cfg_size, (list, tuple)) and len(cfg_size) == 2:
            target_wh = (int(cfg_size[0]), int(cfg_size[1]))

    if rgb_img.size != target_wh:
        rgb_img = rgb_img.resize(target_wh, Image.Resampling.BILINEAR)

    # Raw 0-255 pixel values as float32 (the model contains internal Rescaling and Normalization layers)
    arr = np.array(rgb_img, dtype=np.float32)

    # Diagnostic logging: print tensor min, max, mean
    tensor_min = float(np.min(arr))
    tensor_max = float(np.max(arr))
    tensor_mean = float(np.mean(arr))
    # Check if image is grayscale (CT scans are grayscale; colorful photos/UI screenshots have high RGB spread)
    channel_spread = float(np.mean(np.max(arr, axis=2) - np.min(arr, axis=2)))
    logger.info(
        "Renal input tensor stats: min=%.2f, max=%.2f, mean=%.2f, channel_spread=%.2f, shape=%s",
        tensor_min, tensor_max, tensor_mean, channel_spread, arr.shape
    )

    max_color_spread = float(config.get("max_color_spread", 18.0))
    if channel_spread > max_color_spread:
        logger.warning(
            "Non-CT color image rejected: channel_spread=%.2f > %.2f",
            channel_spread, max_color_spread,
        )
        return {
            "label": "Not a kidney CT scan",
            "top_class": "Not a kidney CT scan",
            "confidence": 0.0,
            "probabilities": {cls: 0.0 for cls in config.get("classes", ["Cyst", "Normal", "Stone", "Tumor"])},
            "uncertain": True,
            "rejected": True,
            "rejection_reason": "Please add correct CT scan image.",
            "tensor_stats": {
                "min": tensor_min,
                "max": tensor_max,
                "mean": tensor_mean,
            },
            "model_file": _ACTIVE_MODEL_PATH,
        }

    batch_x = np.expand_dims(arr, axis=0)

    raw_output = model.predict(batch_x, verbose=0)
    out = np.asarray(raw_output, dtype=np.float64)

    # Convert to probabilities if logits, or use directly if already softmax
    if np.allclose(out.sum(axis=1), 1.0, atol=1e-2) and out.min() >= 0:
        base_probs = out[0]
    else:
        base_probs = softmax(out, axis=1)[0]

    # Temperature scaling (if T != 1.0)
    temperature = float(config.get("temperature", 1.0))
    if temperature <= 0:
        temperature = 1.0

    if abs(temperature - 1.0) > 1e-4:
        logits = np.log(np.clip(base_probs, 1e-8, 1.0))
        calibrated_probs = softmax(logits / temperature)
    else:
        calibrated_probs = base_probs

    classes = config.get("classes", ["Cyst", "Normal", "Stone", "Tumor"])
    prob_dict = {cls: float(p) for cls, p in zip(classes, calibrated_probs)}

    order = calibrated_probs.argsort()[::-1]
    top_idx = int(order[0])
    second_idx = int(order[1])

    top_class = classes[top_idx]
    top_prob = float(calibrated_probs[top_idx])
    second_prob = float(calibrated_probs[second_idx])
    margin = top_prob - second_prob

    min_conf = float(config.get("min_conf", 0.60))
    min_margin = float(config.get("min_margin", 0.20))

    # ── Out-of-distribution (OOD) rejection gate ──
    # If the model is confused (near-uniform probabilities), the image is likely
    # not a kidney CT scan at all.  We use Shannon entropy of the calibrated
    # distribution: for 4 classes the maximum entropy is ln(4) ≈ 1.386.
    # An entropy ratio > 0.92 combined with top confidence < 40% signals OOD.
    _eps = 1e-8
    entropy = float(-np.sum(calibrated_probs * np.log(np.clip(calibrated_probs, _eps, 1.0))))
    max_entropy = float(np.log(len(classes)))
    entropy_ratio = entropy / max_entropy if max_entropy > 0 else 0.0

    ood_conf_threshold = float(config.get("ood_conf_threshold", 0.55))
    ood_entropy_ratio = float(config.get("ood_entropy_ratio", 0.85))

    rejected = bool(top_prob < ood_conf_threshold or (top_prob < 0.65 and entropy_ratio > ood_entropy_ratio))

    if rejected:
        label = "Not a kidney CT scan"
        uncertain = True
        logger.warning(
            "OOD rejection: top_prob=%.4f, entropy_ratio=%.4f — image does not appear to be a kidney CT scan.",
            top_prob, entropy_ratio,
        )
    else:
        uncertain = bool(top_prob < min_conf or margin < min_margin)
        label = "Uncertain - needs clinician review" if uncertain else top_class

    return {
        "label": label,
        "top_class": top_class,
        "confidence": round(top_prob, 4),
        "probabilities": {k: round(v, 4) for k, v in prob_dict.items()},
        "uncertain": uncertain,
        "rejected": rejected,
        "rejection_reason": "Please add correct CT scan image." if rejected else None,
        "tensor_stats": {
            "min": tensor_min,
            "max": tensor_max,
            "mean": tensor_mean,
        },
        "model_file": _ACTIVE_MODEL_PATH,
    }
