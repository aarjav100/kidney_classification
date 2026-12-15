import type { CLASSES } from "@/shared/constants";
export type ClassName = (typeof CLASSES)[number] | "Uncertain - needs clinician review" | (string & {});
export type ViewMode = "Original" | "Overlay" | "Mask";
export interface PredictionResponse {
  predicted_class: ClassName;
  label?: string | undefined;
  top_class?: string | undefined;
  confidence: number;
  probabilities: Record<string, number>;
  uncertain?: boolean | undefined;
  rejected?: boolean | undefined;
  rejection_reason?: string | undefined;
  mask_coverage_percent: number;
  mask_png: string;
  overlay_png: string;
  lesion_center?: { x_pct: number; y_pct: number } | null | undefined;
}
export interface Point {
  x: number;
  y: number;
}
export interface Upload {
  file: File;
  origin: Point;
}
export type AnalysisState =
  | { status: "idle" | "dragOver" }
  | { status: "validating" | "aligning" | "inserting" | "locked" | "analyzing" | "ejecting"; upload: Upload }
  | { status: "result"; upload: Upload; result: PredictionResponse }
  | { status: "error"; upload: Upload | null; message: string };
export type AnalysisEvent =
  | { type: "DRAG_ENTER" | "DRAG_LEAVE" | "RESET" | "VALID" | "ALIGNED" | "INSERTED" | "LOCKED" | "EJECT" | "RETRY" }
  | { type: "UPLOAD"; upload: Upload }
  | { type: "FAIL"; message: string; invalid?: boolean }
  | { type: "SUCCESS"; result: PredictionResponse };
