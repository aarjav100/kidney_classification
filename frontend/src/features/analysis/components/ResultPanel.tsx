import { useState } from "react";
import { CircleCheck, RotateCcw, Info, X, Download, Share2, TriangleAlert, CircleDot } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/ui/Button";
import type { PredictionResponse } from "../types/analysis";
import { percent, coverage } from "../utils/formatters";
import { isLowConfidence, summaries } from "../utils/resultRules";
import { downloadReport } from "../utils/exportReport";
import { ProbabilityBars } from "./ProbabilityBars";
export default function ResultPanel({ result, mock, reset, source }: { result: PredictionResponse; mock: boolean; reset: () => void; source?: string | null }) {
  const [notice, setNotice] = useState(true);
  const [exporting, setExporting] = useState(false);
  const share = async () => {
    const text = `KidneyScan AI${mock ? " — SIMULATED RESULT" : ""}: ${result.predicted_class}, ${percent(result.confidence)} confidence. For research only; not a diagnosis.`;
    try { if (navigator.share) await navigator.share({ title: "KidneyScan AI result", text }); else { await navigator.clipboard.writeText(text); toast.success("Result summary copied"); } } catch { toast.info("Sharing cancelled or unavailable"); }
  };
  return <div className="result-panel" data-testid="result-panel">
    <div className="panel-title"><h2>Analysis Result</h2><CircleCheck className="size-5 text-success" /></div>
    {mock && notice && <div className="mock-note"><Info size={16} /><span>Simulated result — Not an actual prediction</span><Button variant="ghost" size="icon" aria-label="Dismiss simulation notice" onClick={() => setNotice(false)}><X size={14} /></Button></div>}
    {mock && !notice && <p className="simulation-label">SIMULATED RESULT</p>}
    <div className={`result-badge class-${result.predicted_class.toLowerCase()}`}><CircleDot size={24} /><h2>{result.predicted_class === "Stone" ? "Kidney Stone" : result.predicted_class}</h2></div>
    <div className="confidence-block"><div><strong>{percent(result.confidence)}</strong><span>Prediction confidence</span></div><svg className="confidence-ring" viewBox="0 0 80 80" role="meter" aria-label="Prediction confidence" aria-valuenow={result.confidence * 100} aria-valuemin={0} aria-valuemax={100}><circle className="ring-track" cx="40" cy="40" r="33" /><circle className="ring-value" cx="40" cy="40" r="33" pathLength="100" strokeDasharray={`${result.confidence * 100} 100`} /><CircleCheck x="28" y="28" width="24" height="24" /></svg></div>
    <p className="result-summary">{mock ? "Random demo classification. No anatomy was assessed." : summaries[result.predicted_class]}</p>
    <div className="result-divider" /><div className="probability-heading"><h3>Class probabilities</h3><span>CONFIDENCE</span></div><ProbabilityBars probabilities={result.probabilities} />
    <div className="coverage"><div><span>Mask coverage</span><Info size={14} tabIndex={0} aria-label="Percentage of the image area flagged by the AI segmentation mask." title="Percentage of the image area flagged by the AI segmentation mask." /></div><strong>{coverage(result.mask_coverage_percent)}</strong></div>
    {isLowConfidence(result.confidence) && <div className="confidence-warning"><TriangleAlert size={17} /><span>Low confidence — please consult a radiologist.</span></div>}
    <Button onClick={reset} className="w-full mt-6"><RotateCcw />Scan another image</Button>
    <div className="result-actions"><Button variant="outline" disabled={exporting} onClick={async () => { setExporting(true); try { await downloadReport(result, mock, source ?? null); toast.success("Report downloaded"); } catch { toast.error("Report could not be downloaded"); } finally { setExporting(false); } }}><Download />{exporting ? "Exporting…" : "Download report"}<span className="pdf-label">PDF</span></Button><Button variant="outline" onClick={() => void share()}><Share2 />Share</Button></div>
  </div>;
}
