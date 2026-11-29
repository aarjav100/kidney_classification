import type { PredictionResponse } from "../types/analysis";
import { percent, coverage } from "./formatters";
export async function downloadReport(result: PredictionResponse, mock: boolean, source: string | null) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF();
  pdf.setFontSize(22); pdf.text("KidneyScan AI", 20, 25);
  pdf.setFontSize(12); pdf.text("CT slice analysis report", 20, 36);
  pdf.text(new Date().toLocaleString(), 20, 45);
  if (mock) pdf.text("SIMULATED RESULT - Not an actual prediction", 20, 57);
  pdf.setFontSize(18); pdf.text(`Classification: ${result.predicted_class}`, 20, 75);
  pdf.setFontSize(12); pdf.text(`Confidence: ${percent(result.confidence)}`, 20, 88);
  let y = 103;
  for (const [name, probability] of Object.entries(result.probabilities).sort((a, b) => b[1] - a[1])) { pdf.text(`${name}: ${percent(probability)}`, 20, y); y += 9; }
  pdf.text(`Mask coverage: ${coverage(result.mask_coverage_percent)}`, 20, y + 6);
  if (source) {
    const image = new Image(); image.src = source;
    await image.decode();
    const canvas = document.createElement("canvas"); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (context) { context.drawImage(image, 0, 0); const ratio = image.naturalWidth / image.naturalHeight; const height = Math.min(90, 100 / ratio); pdf.addImage(canvas.toDataURL("image/jpeg"), "JPEG", 20, y + 17, height * ratio, height); }
  }
  pdf.setFontSize(10);
  pdf.text("For educational/research use only.", 20, 275);
  pdf.text("Not a substitute for professional medical diagnosis.", 20, 282);
  pdf.save("KidneyScan-report.pdf");
}