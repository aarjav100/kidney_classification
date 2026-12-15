"""
Keras Model Service
- Classifier: yeh hai jo hai ab aage dekte hai.keras via renal_classifier.predict (with rollback support)
- Segmenter / Explanation map: merged_classifier_segmenter.keras (preserved for UNet segmentation)
- Preprocessing: Handled inside renal_classifier.py (model contains internal Resizing, Rescaling, and Normalization)
- Calibration & Uncertainty: Handled inside renal_classifier.py
"""

from __future__ import annotations

import base64
import io
import logging
from pathlib import Path
import sys
from typing import Any, Dict
import numpy as np
from PIL import Image

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Import predict directly from renal_classifier
from renal_classifier import (
    predict as renal_predict,
    load_model as load_renal_model,
    load_config as load_renal_config,
    _import_keras,
    MODEL_PATH as RENAL_MODEL_PATH,
    CALIB_PATH as RENAL_CALIB_PATH,
)

logger = logging.getLogger("renalscan.keras_service")

PROJECT_ROOT = BACKEND_DIR.parent if BACKEND_DIR.name == "backend" else BACKEND_DIR

SEGMENTER_CANDIDATES = [
    BACKEND_DIR / "models" / "merged_classifier_segmenter.keras",
    BACKEND_DIR / "merged_classifier_segmenter.keras",
    PROJECT_ROOT / "merged_classifier_segmenter.keras",
]

CLASS_NAMES = ["Cyst", "Normal", "Stone", "Tumor"]


class KerasService:
    _segmenter_model: Any = None
    _classifier_loaded: bool = False
    _attempted_load: bool = False
    _load_error: str | None = None

    @classmethod
    def get_load_error(cls) -> str | None:
        return cls._load_error

    @classmethod
    def is_loaded(cls) -> bool:
        if not cls._classifier_loaded and not cls._attempted_load:
            try:
                cls.load_model()
            except Exception as e:
                logger.error("Auto load_model failed: %s", e)
        return cls._classifier_loaded or cls._segmenter_model is not None

    @classmethod
    def _register_custom_objects(cls) -> Dict[str, Any]:
        """Custom objects needed for the old UNet segmentation model."""
        import keras

        @keras.saving.register_keras_serializable(package="Custom", name="dice_coef")
        @keras.saving.register_keras_serializable(name="dice_coef")
        def dice_coef(y_true: Any, y_pred: Any, smooth: float = 1e-6) -> Any:
            try:
                import keras.ops as ops
                y_true_f = ops.cast(ops.reshape(y_true, [-1]), "float32")
                y_pred_f = ops.cast(ops.reshape(y_pred, [-1]), "float32")
                intersection = ops.sum(y_true_f * y_pred_f)
                return (2.0 * intersection + smooth) / (ops.sum(y_true_f) + ops.sum(y_pred_f) + smooth)
            except Exception:
                return 0.0

        @keras.saving.register_keras_serializable(package="Custom", name="iou_metric")
        @keras.saving.register_keras_serializable(name="iou_metric")
        def iou_metric(y_true: Any, y_pred: Any, smooth: float = 1e-6) -> Any:
            try:
                import keras.ops as ops
                y_true_f = ops.cast(ops.reshape(y_true, [-1]), "float32")
                y_pred_f = ops.cast(ops.reshape(y_pred, [-1]), "float32")
                intersection = ops.sum(y_true_f * y_pred_f)
                total = ops.sum(y_true_f) + ops.sum(y_pred_f)
                return (intersection + smooth) / (total - intersection + smooth)
            except Exception:
                return 0.0

        @keras.saving.register_keras_serializable(package="Custom", name="bce_dice_loss")
        @keras.saving.register_keras_serializable(name="bce_dice_loss")
        def bce_dice_loss(y_true: Any, y_pred: Any) -> Any:
            try:
                import keras.losses as losses
                return losses.binary_crossentropy(y_true, y_pred) + (1.0 - dice_coef(y_true, y_pred))
            except Exception:
                return 0.0

        return {
            "bce_dice_loss": bce_dice_loss,
            "dice_coef": dice_coef,
            "iou_metric": iou_metric,
        }

    @classmethod
    def load_model(cls) -> None:
        """
        Loads:
        1. Active classifier model via renal_classifier module
        2. merged_classifier_segmenter.keras (preserved for UNet segmentation)
        """
        cls._attempted_load = True
        cls._load_error = None

        # -------------------------------------------------------------
        # 1. Load the new classifier model via renal_classifier
        # -------------------------------------------------------------
        try:
            load_renal_config()
            load_renal_model()
            cls._classifier_loaded = True
            logger.info("Active renal classifier initialized via renal_classifier.")
        except Exception as exc:
            err_msg = str(exc)
            cls._load_error = err_msg
            if "Could not locate function" in err_msg:
                logger.error("FATAL: Failed to load renal classifier because Keras could not locate function: %s", err_msg)
            else:
                logger.error("Failed to initialize renal classifier: %s", exc)
            raise

        # -------------------------------------------------------------
        # 2. Load the old model (retained for segmentation / mask overlay)
        # -------------------------------------------------------------
        seg_path = next((p for p in SEGMENTER_CANDIDATES if p.exists()), None)
        if seg_path:
            try:
                keras = _import_keras()
                logger.info("Preserving old model for segmentation from %s...", seg_path)
                custom_objects = cls._register_custom_objects()
                with keras.saving.custom_object_scope(custom_objects):
                    cls._segmenter_model = keras.saving.load_model(
                        str(seg_path),
                        compile=False,
                        custom_objects=custom_objects,
                        safe_mode=False,
                    )
                logger.info("Old model preserved for segmentation loaded successfully.")
            except Exception as exc:
                logger.warning("Could not load old segmenter model (segmentation will be blank): %s", exc)
        else:
            logger.warning("Old segmenter model not found in candidates: %s", SEGMENTER_CANDIDATES)

    @classmethod
    def run_inference(cls, img: Image.Image) -> Dict[str, Any]:
        """
        Runs classifier (renal_classifier_final.keras via renal_classifier.predict)
        and segmenter (merged_classifier_segmenter.keras).
        """
        # -------------------------------------------------------------
        # 1. Classification via renal_classifier.predict
        # -------------------------------------------------------------
        cls_result = renal_predict(img)

        label = cls_result["label"]
        top_class = cls_result["top_class"]
        confidence = cls_result["confidence"]
        probabilities = cls_result["probabilities"]
        uncertain = cls_result["uncertain"]
        tensor_stats = cls_result.get("tensor_stats", {})

        logger.info(
            "Renal prediction -> %s (top=%s, conf=%.4f, uncertain=%s, stats=%s)",
            label, top_class, confidence, uncertain, tensor_stats
        )

        # -------------------------------------------------------------
        # 2. Segmentation via preserved old model
        # -------------------------------------------------------------
        mask_coverage_percent = 0.0
        mask_png = ""
        overlay_png = ""
        lesion_center = None

        if cls._segmenter_model is not None:
            try:
                # Ensure strict 3-channel RGB input matching (None, 224, 224, 3)
                rgb_seg = img.convert("RGB")
                resized_seg = rgb_seg.resize((224, 224), Image.Resampling.BILINEAR)
                inp_seg = np.expand_dims(np.array(resized_seg, dtype=np.float32), axis=0)
                outputs = cls._segmenter_model.predict(inp_seg, verbose=0)
                if isinstance(outputs, (list, tuple)) and len(outputs) > 1:
                    seg_out = outputs[1]
                elif isinstance(outputs, (list, tuple)):
                    seg_out = outputs[0]
                else:
                    seg_out = outputs

                seg_arr = np.asarray(seg_out, dtype=np.float32)
                if seg_arr.ndim == 4:
                    mask_2d = np.clip(seg_arr[0, :, :, 0], 0.0, 1.0)
                    max_prob = float(mask_2d.max())

                    # Adaptive threshold: prefer 0.35, fallback to 60% of peak if soft activation >= 0.15
                    thresh = 0.35
                    if max_prob >= 0.15 and float((mask_2d > thresh).mean()) < 0.001:
                        thresh = max(0.15, max_prob * 0.6)

                    active_mask = mask_2d > thresh
                    mask_coverage_percent = round(float(active_mask.mean() * 100.0), 2)

                    # Soft grayscale mask (0..255) for crisp Mask view
                    mask_u8 = np.where(active_mask, np.clip(mask_2d * 255.0, 90, 255), 0).astype(np.uint8)
                    pil_mask = Image.fromarray(mask_u8, mode="L")
                    buf = io.BytesIO()
                    pil_mask.save(buf, format="PNG")
                    mask_png = f"data:image/png;base64,{base64.b64encode(buf.getvalue()).decode('ascii')}"

                    # Compute weighted centroid in percentage (0..100) for frontend marker
                    mask_h, mask_w = mask_2d.shape
                    if active_mask.any():
                        ys, xs = np.where(active_mask)
                        weights = mask_2d[ys, xs]
                        w_sum = float(weights.sum())
                        if w_sum > 0:
                            cx_pct = round(float((xs * weights).sum() / w_sum) / mask_w * 100.0, 1)
                            cy_pct = round(float((ys * weights).sum() / w_sum) / mask_h * 100.0, 1)
                            lesion_center = {"x_pct": cx_pct, "y_pct": cy_pct}

                    # High-contrast translucent overlay + bright boundary contour
                    base = rgb_seg.resize((mask_w, mask_h), Image.Resampling.BILINEAR).convert("RGBA")
                    overlay_arr = np.zeros((mask_h, mask_w, 4), dtype=np.uint8)

                    # Fill affected region in red/coral proportional to probability
                    alpha_vals = np.clip(mask_2d * 220.0, 100, 185).astype(np.uint8)
                    overlay_arr[active_mask, 0] = 239
                    overlay_arr[active_mask, 1] = 68
                    overlay_arr[active_mask, 2] = 68
                    overlay_arr[active_mask, 3] = alpha_vals[active_mask]

                    # Highlight border pixels in bright amber/yellow for clear lesion delineation
                    padded = np.pad(active_mask, 1, mode="constant", constant_values=False)
                    eroded = (
                        padded[1:-1, 1:-1]
                        & padded[:-2, 1:-1]
                        & padded[2:, 1:-1]
                        & padded[1:-1, :-2]
                        & padded[1:-1, 2:]
                    )
                    edge_mask = active_mask & ~eroded
                    overlay_arr[edge_mask, 0] = 251
                    overlay_arr[edge_mask, 1] = 191
                    overlay_arr[edge_mask, 2] = 36
                    overlay_arr[edge_mask, 3] = 240

                    overlay_pil = Image.fromarray(overlay_arr, mode="RGBA")
                    composited = Image.alpha_composite(base, overlay_pil)
                    buf_ov = io.BytesIO()
                    composited.save(buf_ov, format="PNG")
                    overlay_png = f"data:image/png;base64,{base64.b64encode(buf_ov.getvalue()).decode('ascii')}"
                    logger.info(
                        "Segmentation complete: max_prob=%.3f, thresh=%.2f, coverage=%.2f%%, center=%s",
                        max_prob, thresh, mask_coverage_percent, lesion_center,
                    )
            except Exception as exc:
                logger.warning("Error running segmentation from old model: %s", exc)

        if not mask_png:
            blank = np.zeros((img.height, img.width), dtype=np.uint8)
            buf = io.BytesIO()
            Image.fromarray(blank, mode="L").save(buf, format="PNG")
            empty_uri = f"data:image/png;base64,{base64.b64encode(buf.getvalue()).decode('ascii')}"
            mask_png = empty_uri
            overlay_png = empty_uri

        return {
            "predicted_class": label,
            "label": label,
            "top_class": top_class,
            "confidence": confidence,
            "probabilities": probabilities,
            "uncertain": uncertain,
            "rejected": cls_result.get("rejected", False),
            "rejection_reason": cls_result.get("rejection_reason"),
            "mask_coverage_percent": mask_coverage_percent,
            "mask_png": mask_png,
            "overlay_png": overlay_png,
            "lesion_center": lesion_center,
            "tensor_stats": tensor_stats,
        }
