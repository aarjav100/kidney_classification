import { useEffect, useRef, useState } from "react";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import { Download, Maximize, Minus, Plus, RotateCcw, SlidersHorizontal, Move, ScanLine, ImageUp } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Switch } from "@/components/ui/switch";
import { ViewToggle } from "./ViewToggle";
import { ScanLine as ScanEffect } from "./ScanLine";
import type { PredictionResponse, ViewMode } from "../types/analysis";
export function CTViewer({ source, result, view, setView, busy, mock, reduced, browse }: {
  source: string | null; result: PredictionResponse | null; view: ViewMode; setView: (mode: ViewMode) => void;
  busy: boolean; mock: boolean; reduced: boolean; browse: () => void;
}) {
  const [opacity, setOpacity] = useState(65);
  const [highlight, setHighlight] = useState(true);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [settings, setSettings] = useState(false);
  const [zoom, setZoom] = useState(1);
  const wrapper = useRef<HTMLDivElement>(null);
  const base = view === "Mask" && result ? result.mask_png : source;
  useEffect(() => { setBrightness(100); setContrast(100); setOpacity(65); setHighlight(true); }, [source]);
  const download = async () => {
    if (!base) return;
    const image = new Image(); image.src = base; await image.decode();
    const canvas = document.createElement("canvas"); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d"); if (!context) return;
    context.filter = `brightness(${brightness}%) contrast(${contrast}%)`; context.drawImage(image, 0, 0);
    if (view === "Overlay" && result && highlight && !mock) { const overlay = new Image(); overlay.src = result.overlay_png; await overlay.decode(); context.globalAlpha = opacity / 100; context.drawImage(overlay, 0, 0, canvas.width, canvas.height); }
    const link = document.createElement("a"); link.href = canvas.toDataURL("image/png"); link.download = `KidneyScan-${view.toLowerCase()}.png`; link.click();
  };
  return <div ref={wrapper} className="viewer-shell">
    <div className="viewer-controls"><ViewToggle view={view} onChange={setView} /><span className="viewer-modality"><ScanLine size={13} /> AXIAL · CT</span></div>
    <TransformWrapper key={source} minScale={1} maxScale={8} wheel={{ step: 0.08 }} doubleClick={{ mode: "reset" }} onTransformed={(_, state) => setZoom(state.scale)}>
      {({ zoomIn, zoomOut, resetTransform }) => <>
        <div className="ct-viewport" data-testid="ct-viewport">
          {base ? <TransformComponent wrapperClass="zoom-wrapper" contentClass="zoom-content">
            <div className="image-stack" style={{ filter: `brightness(${brightness}%) contrast(${contrast}%)` }}>
              <img key={base} className="viewer-image" src={base} alt={view === "Mask" ? "Segmentation mask" : "Uploaded CT slice"} draggable={false} />
              {view === "Overlay" && result && highlight && !mock && <img className="real-overlay" src={result.overlay_png} alt={`${result.predicted_class} segmentation`} style={{ opacity: opacity / 100 }} />}
            </div>
          </TransformComponent> : <div className="viewer-empty"><div className="empty-scan-art"><ScanLine size={68} strokeWidth={1} /><span /></div><h2>Every slice tells a story.</h2><p>Upload a CT slice to begin</p><Button onClick={browse} disabled={busy}><ImageUp />Choose CT image</Button></div>}
          {source && <><div className="viewer-corner top-left">AXIAL — CT<br /><span>SLICE 01 / 01</span></div><div className="viewer-corner bottom-left">{view.toUpperCase()}<br /><span>UPLOADED SLICE</span></div><div className="viewer-corner bottom-right">{Math.round(zoom * 100)}%</div></>}
          {busy && source && <ScanEffect reduced={reduced} />}
        </div>
        <div className="viewer-toolbar" role="toolbar" aria-label="Image tools">
          <div className="tool-group"><Button variant="ghost" size="icon" title="Zoom out" aria-label="Zoom out" disabled={!source} onClick={() => zoomOut()}><Minus /></Button><span className="zoom-value">{Math.round(zoom * 100)}%</span><Button variant="ghost" size="icon" title="Zoom in" aria-label="Zoom in" disabled={!source} onClick={() => zoomIn()}><Plus /></Button><span className="tool-divider" /><Move size={16} className="text-muted-foreground" aria-label="Drag to pan" /><Button variant="ghost" size="icon" title="Reset view" aria-label="Reset view" disabled={!source} onClick={() => { resetTransform(); setBrightness(100); setContrast(100); }}><RotateCcw /></Button></div>
          <div className="tool-group"><Button variant="ghost" size="icon" title="Brightness and contrast" aria-label="Brightness and contrast" aria-pressed={settings} onClick={() => setSettings(!settings)}><SlidersHorizontal /></Button><Button variant="ghost" size="icon" title="Fullscreen" aria-label="Fullscreen" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void wrapper.current?.requestFullscreen(); }}><Maximize /></Button><Button variant="ghost" size="icon" title="Download image" aria-label="Download image" disabled={!source} onClick={() => void download()}><Download /></Button></div>
        </div>
      </>}
    </TransformWrapper>
    {settings && <div className="image-adjustments">{([["Brightness", brightness, setBrightness], ["Contrast", contrast, setContrast]] as const).map(([label, value, setter]) => <label key={label}>{label}<input type="range" min="40" max="180" value={value} onChange={event => setter(Number(event.target.value))} /><span>{value}%</span></label>)}</div>}
    {result && view === "Overlay" && <div className="overlay-settings">{mock ? <span>Demo classification · No detected region or segmentation</span> : <><label className="flex items-center gap-2"><Switch checked={highlight} onCheckedChange={setHighlight} aria-label="Show segmentation" />Segmentation</label><label className="opacity-control">Opacity<input aria-label="Overlay opacity" type="range" min="0" max="100" value={opacity} onChange={event => setOpacity(Number(event.target.value))} /><span>{opacity}%</span></label></>}</div>}
  </div>;
}
