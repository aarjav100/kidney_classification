import { memo, useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { predict, type PredictionResponse } from "../services/analysisApi";
import { prepareDicom } from "../utils/dicom";
import { validateFile } from "../utils/validateFile";

const CLASSES = ["Normal", "Cyst", "Stone", "Tumor"] as const;
type ClassName = (typeof CLASSES)[number] | "Uncertain - needs clinician review" | "Not a kidney CT scan" | "Error";

const CLINICAL_DESCRIPTIONS: Record<string, string> = {
  Normal: "No suspicious region found in either kidney. Parenchymal density is symmetrical and unremarkable.",
  Cyst: "A fluid-filled round region was detected. Most cysts are benign; follow-up depends on Bosniak grading.",
  Stone: "A bright, dense spot consistent with a kidney stone was detected.",
  Tumor: "An irregular hypervascular mass was detected in the renal cortex. Specialist review is urgently indicated.",
  "Uncertain - needs clinician review":
    "The model uncertainty threshold was triggered (confidence < 60% or margin < 20%). A clinical specialist review is recommended.",
  "Not a kidney CT scan":
    "Please add correct CT scan image. The uploaded image does not appear to be a valid kidney CT scan.",
};

/** Checks whether an uploaded image is grayscale like a CT scan (rejects colorful photos/screenshots). */
function isColorNonCtImage(img: HTMLImageElement | null): boolean {
  if (!img || !img.naturalWidth || !img.naturalHeight) return false;
  try {
    const sampleSize = 64;
    const offscreen = document.createElement("canvas");
    offscreen.width = sampleSize;
    offscreen.height = sampleSize;
    const ctx = offscreen.getContext("2d");
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
    const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);
    let totalSpread = 0;
    const pixels = sampleSize * sampleSize;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      totalSpread += Math.max(r, g, b) - Math.min(r, g, b);
    }
    return totalSpread / pixels > 35;
  } catch {
    return false;
  }
}

interface ScanInferenceWorkstationProps {
  onRunAudit?: () => void;
}

export const ScanInferenceWorkstation = memo(function ScanInferenceWorkstation({ }: ScanInferenceWorkstationProps) {
  const [inViewer, setInViewer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [progressWidth, setProgressWidth] = useState(0);
  const [resultReady, setResultReady] = useState(false);
  const [verdict, setVerdict] = useState<ClassName>("Normal");
  const [detailText, setDetailText] = useState("");
  const [apiError, setApiError] = useState<string | null>(null);
  const [probs, setProbs] = useState<Record<string, number>>({ Normal: 99.4, Cyst: 0.2, Stone: 0.2, Tumor: 0.2 });
  const [topConfidence, setTopConfidence] = useState(99.4);

  const [heatmapOn, setHeatmapOn] = useState(false);
  const [viewLayer, setViewLayer] = useState<"overlay" | "mask">("overlay");
  const [overlayPng, setOverlayPng] = useState<string | null>(null);
  const [maskPng, setMaskPng] = useState<string | null>(null);
  const [maskCoverage, setMaskCoverage] = useState<number>(0);
  const [markerOn, setMarkerOn] = useState(true);
  const [markerPos, setMarkerPos] = useState({ left: 62.4, top: 56.7, label: "Stone suspected · left kidney" });
  const [inverted, setInverted] = useState(false);
  const [latencyMs, setLatencyMs] = useState(142);
  const [activeStudyId, setActiveStudyId] = useState("ANON-0427");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const outputSectionRef = useRef<HTMLDivElement | null>(null);

  const drawScan = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const cx = cv.getContext("2d");
    if (!cx) return;

    cx.clearRect(0, 0, 420, 420);

    if (imgRef.current) {
      cx.save();
      if (inverted) {
        cx.filter = "invert(1)";
      }
      const iw = imgRef.current.width;
      const ih = imgRef.current.height;
      const scale = Math.min(420 / iw, 420 / ih);
      const nw = iw * scale;
      const nh = ih * scale;
      cx.drawImage(imgRef.current, (420 - nw) / 2, (420 - nh) / 2, nw, nh);
      cx.restore();
      return;
    }

    cx.fillStyle = "#080c10";
    cx.fillRect(0, 0, 420, 420);

    cx.save();
    if (inverted) {
      cx.filter = "invert(1)";
    }

    const bgGrad = cx.createRadialGradient(210, 210, 40, 210, 210, 190);
    bgGrad.addColorStop(0, "#334155");
    bgGrad.addColorStop(0.55, "#1e293b");
    bgGrad.addColorStop(1, "#020617");
    cx.fillStyle = bgGrad;
    cx.beginPath();
    cx.ellipse(210, 215, 165, 130, 0, 0, Math.PI * 2);
    cx.fill();

    cx.fillStyle = "#e2e8f0";
    cx.beginPath();
    cx.ellipse(210, 285, 22, 26, 0, 0, Math.PI * 2);
    cx.fill();

    const gR = cx.createRadialGradient(145, 225, 10, 145, 225, 45);
    gR.addColorStop(0, "#cbd5e1");
    gR.addColorStop(0.7, "#64748b");
    gR.addColorStop(1, "#334155");
    cx.fillStyle = gR;
    cx.beginPath();
    cx.ellipse(145, 225, 40, 60, -0.2, 0, Math.PI * 2);
    cx.fill();

    const gL = cx.createRadialGradient(275, 225, 10, 275, 225, 45);
    gL.addColorStop(0, "#cbd5e1");
    gL.addColorStop(0.7, "#64748b");
    gL.addColorStop(1, "#334155");
    cx.fillStyle = gL;
    cx.beginPath();
    cx.ellipse(275, 225, 40, 60, 0.2, 0, Math.PI * 2);
    cx.fill();

    cx.fillStyle = "#ffffff";
    cx.beginPath();
    cx.arc(265, 238, 7, 0, Math.PI * 2);
    cx.fill();

    cx.restore();
  }, [inverted]);

  useEffect(() => {
    drawScan();
  }, [drawScan, inViewer]);

  const runAnalysisWorkflow = useCallback((fileObj: File | Blob | null, fallbackLabel = "Stone") => {
    setInViewer(true);
    setBusy(true);
    setResultReady(false);
    setApiError(null);
    setHeatmapOn(false);
    setViewLayer("overlay");
    setOverlayPng(null);
    setMaskPng(null);
    setMaskCoverage(0);
    setStepIndex(0);
    setProgressWidth(25);

    const startTime = performance.now();

    setTimeout(() => {
      setStepIndex(1);
      setProgressWidth(50);

      setTimeout(() => {
        setStepIndex(2);
        setProgressWidth(75);

        setTimeout(async () => {
          setStepIndex(3);
          setProgressWidth(100);

          let detectedClass: ClassName = (fallbackLabel as ClassName) || "Stone";
          let pVals = { Normal: 4.8, Cyst: 3.2, Stone: 88.4, Tumor: 3.6 };
          let conf = 88.4;
          let errorMessage: string | null = null;
          let segOverlay: string | null = null;
          let segMask: string | null = null;
          let segCoverage = 0;
          let segCenter: { x_pct: number; y_pct: number } | null = null;

          if (fileObj instanceof File) {
            if (isColorNonCtImage(imgRef.current)) {
              toast.error("Please add correct CT scan image.");
              detectedClass = "Not a kidney CT scan";
              conf = 0;
              pVals = { Cyst: 0, Normal: 0, Stone: 0, Tumor: 0 };
            } else {
              try {
                const res: PredictionResponse = await predict(fileObj);

                if (res.rejected || res.label === "Not a kidney CT scan") {
                  toast.error(res.rejection_reason || "Please add correct CT scan image.");
                  detectedClass = "Not a kidney CT scan";
                  conf = Math.round(res.confidence * 1000) / 10;
                  pVals = {
                    Cyst: Math.round(res.probabilities.Cyst * 1000) / 10,
                    Normal: Math.round(res.probabilities.Normal * 1000) / 10,
                    Stone: Math.round(res.probabilities.Stone * 1000) / 10,
                    Tumor: Math.round(res.probabilities.Tumor * 1000) / 10,
                  };
                } else {
                  detectedClass = (res.top_class || res.predicted_class || res.label || fallbackLabel || "Normal") as ClassName;
                  conf = Math.round(res.confidence * 1000) / 10;
                  pVals = {
                    Cyst: Math.round(res.probabilities.Cyst * 1000) / 10,
                    Normal: Math.round(res.probabilities.Normal * 1000) / 10,
                    Stone: Math.round(res.probabilities.Stone * 1000) / 10,
                    Tumor: Math.round(res.probabilities.Tumor * 1000) / 10,
                  };
                  segOverlay = res.overlay_png || null;
                  segMask = res.mask_png || null;
                  segCoverage = Math.round((res.mask_coverage_percent ?? 0) * 100) / 100;
                  segCenter = res.lesion_center ?? null;
                  toast.success(`Analysis complete: ${detectedClass} (${conf}%)`);
                }
              } catch (err) {
                errorMessage =
                  err instanceof Error
                    ? err.message
                    : "Cannot reach the analysis backend. Make sure the backend server is running.";
                detectedClass = "Error";
                conf = 0;
                pVals = { Normal: 0, Cyst: 0, Stone: 0, Tumor: 0 };
                toast.error(errorMessage);
              }
            }
          } else if (fallbackLabel === "Tumor") {
            detectedClass = "Tumor";
            conf = 98.2;
            pVals = { Normal: 0.2, Cyst: 0.8, Stone: 0.8, Tumor: 98.2 };
          } else if (fallbackLabel === "Cyst") {
            detectedClass = "Cyst";
            conf = 96.7;
            pVals = { Normal: 1.1, Cyst: 96.7, Stone: 1.2, Tumor: 1.0 };
          } else if (fallbackLabel === "Normal") {
            detectedClass = "Normal";
            conf = 99.4;
            pVals = { Normal: 99.4, Cyst: 0.2, Stone: 0.2, Tumor: 0.2 };
          }

          setTimeout(() => {
            const duration = Math.round(performance.now() - startTime);
            setLatencyMs(duration > 0 ? duration : 142);
            setApiError(errorMessage);
            setVerdict(detectedClass);
            setTopConfidence(conf);
            setProbs(pVals);
            setOverlayPng(segOverlay);
            setMaskPng(segMask);
            setMaskCoverage(segCoverage);
            if (segOverlay && segCoverage > 0 && detectedClass !== "Normal") {
              setHeatmapOn(true);
            }
            setDetailText(errorMessage || CLINICAL_DESCRIPTIONS[detectedClass] || CLINICAL_DESCRIPTIONS.Normal);
            setBusy(false);
            setResultReady(true);
            setStepIndex(4);

            if (detectedClass === "Not a kidney CT scan") {
              setMarkerPos({ left: 50.0, top: 50.0, label: "Not a kidney CT scan" });
            } else if (segCenter) {
              setMarkerPos({
                left: segCenter.x_pct,
                top: segCenter.y_pct,
                label: `${detectedClass} region (${segCoverage}% area)`,
              });
            } else if (detectedClass === "Stone") {
              setMarkerPos({ left: 62.4, top: 56.7, label: "Stone suspected · left kidney" });
            } else if (detectedClass === "Tumor") {
              setMarkerPos({ left: 32.0, top: 41.5, label: "Tumor focus · RCC upper pole" });
            } else if (detectedClass === "Cyst") {
              setMarkerPos({ left: 34.0, top: 53.0, label: "Simple cortical fluid cyst" });
            } else {
              setMarkerPos({ left: 50.0, top: 50.0, label: "Bilateral parenchyma unremarkable" });
            }
          }, 900);
        }, 900);
      }, 900);
    }, 900);
  }, []);

  const handleFileUpload = async (file: File) => {
    const errorMsg = validateFile(file);
    if (errorMsg) {
      toast.error(errorMsg);
      return;
    }

    setActiveStudyId(file.name.slice(0, 18));

    if (file.name.toLowerCase().endsWith(".dcm") || file.name.toLowerCase().endsWith(".dicom")) {
      try {
        const dicom = await prepareDicom(file);
        const img = new Image();
        img.onload = () => {
          imgRef.current = img;
          drawScan();
        };
        img.src = dicom.dataUrl;
      } catch (e: any) {
        toast.error("Could not parse DICOM file: " + e.message);
      }
    } else {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        imgRef.current = img;
        drawScan();
      };
      img.src = url;
    }

    runAnalysisWorkflow(file);
  };

  const resetViewer = () => {
    imgRef.current = null;
    setInViewer(false);
    setBusy(false);
    setResultReady(false);
    setStepIndex(0);
    setProgressWidth(0);
    setHeatmapOn(false);
    setInverted(false);
    setActiveStudyId("ANON-0427");
  };

  const handleExportReport = () => {
    const reportPayload = {
      study_id: activeStudyId,
      model: "yeh hai jo hai ab aage dekte hai.keras",
      verdict,
      confidence_percent: topConfidence,
      probabilities: probs,
      latency_ms: latencyMs,
      timestamp: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(reportPayload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `renalscan-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Diagnostic report exported.");
  };

  const steps = [
    "Clean and resize image",
    "Find both kidneys",
    "Classify tissue",
    "Build explanation map",
  ];

  const isRejected = verdict === "Not a kidney CT scan";
  const isError = verdict === "Error";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start w-full">
      {/* LEFT PANEL: Scan Upload & CT Viewer (6 cols) */}
      <section className="lg:col-span-6 rounded-2xl bg-white border border-slate-200/90 p-5 shadow-2xs flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700">
              <span className="material-symbols-outlined text-[16px]">upload_file</span>
            </span>
            <h2 className="text-sm font-bold text-slate-900 !m-0">1. Upload scan</h2>
          </div>

          {inViewer && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md truncate max-w-[160px]">
                {activeStudyId} · RenalScan Viewer
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[14px]">upload</span>
                <span>New</span>
              </button>
            </div>
          )}
        </div>

        {/* Upload Dropzone */}
        <div
          id="drop"
          style={{ display: inViewer ? "none" : "flex" }}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            e.currentTarget.classList.add("border-teal-500", "bg-teal-50/40");
          }}
          onDragLeave={(e) => {
            e.currentTarget.classList.remove("border-teal-500", "bg-teal-50/40");
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.currentTarget.classList.remove("border-teal-500", "bg-teal-50/40");
            if (e.dataTransfer.files?.[0]) {
              handleFileUpload(e.dataTransfer.files[0]);
            }
          }}
          className="flex flex-col items-center justify-center text-center p-8 rounded-xl border-2 border-dashed border-teal-300 bg-slate-50/60 hover:bg-teal-50/30 hover:border-teal-500 transition-all cursor-pointer min-h-[320px]"
        >
          <div className="w-14 h-14 rounded-2xl bg-white border border-teal-200 flex items-center justify-center mb-4 shadow-xs">
            <svg className="w-7 h-7 text-teal-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />
            </svg>
          </div>
          <b className="text-base text-slate-900 font-bold mb-1">Load CT study into viewer</b>
          <span className="text-xs text-slate-500 mb-5">
            or click to browse · PNG, JPG, DICOM slice
          </span>

          <button
            id="sample"
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              runAnalysisWorkflow(null, "Stone");
            }}
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors shadow-xs"
          >
            Try a sample scan
          </button>

          <input
            id="file"
            ref={fileInputRef}
            type="file"
            accept="image/*,.dcm,.dicom"
            hidden
            onChange={(e) => {
              if (e.target.files?.[0]) {
                handleFileUpload(e.target.files[0]);
                e.target.value = "";
              }
            }}
          />
        </div>

        {/* Sample quick presets */}
        {!inViewer && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] font-medium text-slate-500">Quick sample presets:</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(["Normal", "Cyst", "Stone", "Tumor"] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => runAnalysisWorkflow(null, preset)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 border border-slate-200 hover:border-teal-200 text-slate-700 hover:text-teal-800 text-[11px] font-semibold transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Active CT Viewer */}
        <div id="viewer" style={{ display: inViewer ? "flex" : "none" }} className="flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                onClick={() => setInverted(!inverted)}
                aria-label="Invert Colors"
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${inverted ? "bg-teal-600 text-white" : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200"
                  }`}
                type="button"
              >
                <span className="material-symbols-outlined text-[15px]">invert_colors</span>
                <span>Invert</span>
              </button>

              <button
                onClick={() => setMarkerOn(!markerOn)}
                aria-label={markerOn ? "Hide infected-area marker" : "Show infected-area marker"}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${markerOn ? "bg-teal-600 text-white" : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200"
                  }`}
                type="button"
              >
                <span className="material-symbols-outlined text-[15px]">my_location</span>
                <span>{markerOn ? "Hide infected-area marker" : "Show infected-area marker"}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {heatmapOn && (overlayPng || maskPng) && (
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setViewLayer("overlay")}
                    className={`px-2 py-0.5 rounded-md transition-colors ${
                      viewLayer === "overlay" ? "bg-teal-600 text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Overlay
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewLayer("mask")}
                    className={`px-2 py-0.5 rounded-md transition-colors ${
                      viewLayer === "mask" ? "bg-teal-600 text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Mask
                  </button>
                </div>
              )}

              <button
                id="heatBtn"
                disabled={!resultReady || isRejected || isError}
                onClick={() => setHeatmapOn(!heatmapOn)}
                aria-label="Show where the model looked"
                className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${heatmapOn
                    ? "bg-teal-600 text-white"
                    : "bg-white text-teal-800 hover:bg-teal-50 border border-teal-200"
                  }`}
                type="button"
              >
                <span className="material-symbols-outlined text-[15px]">layers</span>
                <span>{heatmapOn ? "Hide explanation map" : "Show where the model looked"}</span>
              </button>
            </div>
          </div>

          <div
            id="stage"
            className="relative w-full aspect-square max-h-[380px] mx-auto bg-black rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center"
          >
            <canvas ref={canvasRef} width={420} height={420} className="w-full h-full object-contain" />

              {heatmapOn && resultReady && !isRejected && !isError && (
                (viewLayer === "mask" ? maskPng : overlayPng) && maskCoverage > 0 ? (
                  <img
                    src={(viewLayer === "mask" ? maskPng : overlayPng) || ""}
                    alt={viewLayer === "mask" ? "Segmentation mask" : "Affected region overlay"}
                    className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                  />
                ) : verdict !== "Normal" ? (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background: `radial-gradient(circle 72px at ${markerPos.left}% ${markerPos.top}%, ${verdict === "Tumor"
                          ? "rgba(244, 63, 94, 0.48)"
                          : verdict === "Stone"
                            ? "rgba(245, 158, 11, 0.48)"
                            : "rgba(20, 184, 166, 0.48)"
                        }, transparent 80%)`,
                    }}
                  />
                ) : null
              )}

            {busy && (
              <div className="absolute inset-x-0 top-0 h-0.5 bg-teal-400 shadow-[0_0_16px_rgba(45,212,191,0.9)] animate-[scan_1.8s_linear_infinite]" />
            )}

              { markerOn && resultReady && verdict !== "Normal" && !isRejected && !isError && (
                <div
                  className="absolute pointer-events-none"
                  style={{ left: `${markerPos.left}%`, top: `${markerPos.top}%`, transform: "translate(-50%, -50%)" }}
                >
                  <div className="w-7 h-7 rounded-full border-2 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.7)] flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-amber-300" />
                  </div>
                </div>
              )}
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                id="prog"
                className="h-full bg-teal-600 transition-all duration-500 rounded-full"
                style={{ width: `${progressWidth}%` }}
              />
            </div>

            <ul id="steps" className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] font-medium">
              {steps.map((label, idx) => {
                const isDone = idx < stepIndex;
                const isCurrent = idx === stepIndex && busy;
                return (
                  <li
                    key={label}
                    className={`px-2.5 py-1.5 rounded-lg border truncate transition-colors ${isDone
                        ? "done bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold"
                        : isCurrent
                          ? "on bg-teal-50 border-teal-400 text-teal-800 font-semibold"
                          : "bg-slate-50 border-slate-200 text-slate-400"
                      }`}
                  >
                    {label}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      {/* RIGHT PANEL: Diagnostic Prediction & Findings (6 cols) */}
      <section
        id="output-section"
        ref={outputSectionRef}
        className="lg:col-span-6 rounded-2xl bg-white border border-slate-200/90 p-5 shadow-2xs flex flex-col justify-between gap-5 min-h-[420px] scroll-mt-20"
      >
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700">
                <span className="material-symbols-outlined text-[16px]">psychology</span>
              </span>
              <h2 className="text-sm font-bold text-slate-900 !m-0">2. Prediction</h2>
            </div>

            {resultReady && (
              <span
                className={`text-[11px] font-mono px-2.5 py-0.5 rounded-full font-bold ${
                  isRejected || isError
                    ? "bg-red-50 text-red-700 border border-red-200"
                    : verdict === "Tumor"
                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                    : verdict === "Stone"
                    ? "bg-amber-50 text-amber-700 border border-amber-200"
                    : verdict === "Cyst"
                    ? "bg-teal-50 text-teal-800 border border-teal-200"
                    : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                }`}
              >
                {isRejected
                  ? "INVALID IMAGE"
                  : isError
                  ? "BACKEND ERROR"
                  : verdict === "Tumor"
                  ? "HIGH RISK"
                  : verdict === "Normal"
                  ? "NORMAL"
                  : "PATHOLOGY"}
              </span>
            )}
        </div>

        {!resultReady ? (
          <div className="flex flex-col items-center justify-center text-center py-16 px-4">
            {busy ? (
              <>
                <div className="w-10 h-10 rounded-full border-2 border-teal-200 border-t-teal-600 animate-spin mb-3" />
                <p className="text-sm font-semibold text-slate-800">Analyzing CT slice...</p>
                <p className="text-xs text-slate-500 mt-1">Running renal tissue classification</p>
              </>
            ) : (
              <>
                <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-400 mb-3">
                  <span className="material-symbols-outlined text-[24px]">analytics</span>
                </div>
                <p className="text-sm text-slate-500 max-w-xs">
                  Your prediction will appear here after the scan is analyzed.
                </p>
              </>
            )}
          </div>
        ) : isError ? (
          <div className="flex flex-col gap-3 p-5 rounded-xl bg-amber-50 border border-amber-200">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-amber-600 text-[24px]">cloud_off</span>
              <span id="vname" className="text-lg font-bold text-amber-900">
                Backend Inference Unavailable
              </span>
            </div>
            <p className="text-xs text-amber-800 leading-relaxed">
              {apiError || "Could not reach the Keras backend API. Make sure the FastAPI backend is running and VITE_API_URL is configured."}
            </p>
            <button
              onClick={resetViewer}
              className="mt-1 self-start px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors"
              type="button"
            >
              Try Again
            </button>
          </div>
        ) : isRejected ? (
          <div className="flex flex-col gap-3 p-5 rounded-xl bg-red-50 border border-red-200">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-red-600 text-[24px]">warning</span>
              <span id="vname" className="text-lg font-bold text-red-800">
                Please add correct CT scan image
              </span>
            </div>
            <p className="text-xs text-red-700 leading-relaxed">
              The uploaded image does not appear to be a valid kidney CT scan. Please add a correct non-contrast abdominal CT slice.
            </p>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="mt-1 self-start px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
              type="button"
            >
              <span className="material-symbols-outlined text-[16px]">upload_file</span>
              Add Correct CT Scan Image
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                  Detected Class
                </span>
                <span id="vname" className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  {verdict}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">
                  Confidence
                </span>
                <span className="text-2xl sm:text-3xl font-mono font-bold text-teal-700">
                  {topConfidence}%
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">{detailText}</p>

            {maskCoverage > 0 && (
              <div className="flex items-center justify-between px-3.5 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs">
                <span className="font-semibold text-rose-800 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  Segmented Affected Region
                </span>
                <span className="font-mono font-bold text-rose-700">{maskCoverage}% slice area</span>
              </div>
            )}

            <div className="flex flex-col gap-3">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Class Probabilities
              </span>

              {(
                [
                  { name: "Normal", bar: "bg-emerald-500" },
                  { name: "Cyst", bar: "bg-teal-500" },
                  { name: "Stone", bar: "bg-amber-500" },
                  { name: "Tumor", bar: "bg-rose-500" },
                ] as const
              ).map((item) => {
                const val = probs[item.name] ?? 0;
                return (
                  <div key={item.name} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-semibold ${verdict === item.name ? "text-slate-900" : "text-slate-600"}`}>
                        {item.name}
                      </span>
                      <span className="font-mono font-semibold text-slate-800">{val}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${item.bar} rounded-full transition-all duration-500`}
                        style={{ width: `${val}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
    </div>

        {
    resultReady && (
      <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-mono text-slate-400">
          {latencyMs} ms · yeh hai jo hai ab aage dekte hai.keras
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={resetViewer}
            type="button"
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
          >
            New scan
          </button>
            {!isRejected && !isError && (
          <button
            onClick={handleExportReport}
            type="button"
            className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[15px]">download</span>
            <span>Export Report</span>
          </button>
              )}
        </div>
      </div>
    )
  }
      </section >
    </div >
  );
});
