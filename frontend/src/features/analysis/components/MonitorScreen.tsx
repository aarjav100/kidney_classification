import type { RefObject } from "react";
import monitor from "@/assets/ct-monitor.jpg";
import defaultCT from "@/assets/default-ct.jpg";
import type { AnalysisState, PredictionResponse, ViewMode } from "../types/analysis";
import type { useDragAndDrop } from "../hooks/useDragAndDrop";
import { ScanLine } from "./ScanLine";
export function MonitorScreen({ source, status, result, view, screenRef, slotRef, feedRef, reduced, dnd, busy }: {
  source: string | null; status: AnalysisState["status"]; result: PredictionResponse | null;
  view: ViewMode; screenRef: RefObject<HTMLDivElement | null>;
  slotRef: RefObject<HTMLDivElement | null>; feedRef: RefObject<HTMLImageElement | null>;
  reduced: boolean; dnd: ReturnType<typeof useDragAndDrop>; busy: boolean;
}) {
  const feeding = ["inserting", "ejecting"].includes(status);
  const visibleSource = source && !["validating", "aligning", "inserting", "ejecting"].includes(status) ? source : defaultCT;
  const overlay = result && view !== "Original" ? (view === "Mask" ? result.mask_png : result.overlay_png) : null;
  return (
    <div className={`monitor ${status === "dragOver" ? "monitor-highlight" : ""}`} data-phase={status}
      role="button" tabIndex={busy ? -1 : 0} aria-label="Drop your CT scan here" aria-disabled={busy}
      onClick={dnd.browse} onKeyDown={dnd.keyDown} onDragEnter={dnd.dragEnter}
      onDragLeave={dnd.dragLeave} onDragOver={event => event.preventDefault()} onDrop={dnd.drop}>
      <img className="monitor-photo" src={monitor} alt="Medical CT display monitor" width={1200} height={912} />
      <div ref={slotRef} className="monitor-slot" data-testid="monitor-slot" aria-hidden />
      <div ref={screenRef} className={`monitor-screen ${status === "locked" ? "screen-landing" : ""}`} data-testid="monitor-screen">
        <img className={`ct-layer ${feeding ? "feed-default" : ""}`} src={visibleSource}
          alt={visibleSource === defaultCT ? "Illustrative abdominal CT slice" : "Uploaded CT image"} />
        {feeding && source && <div className="insertion-clip"><img ref={feedRef} className="ct-layer feed-image" src={source} alt="CT image being fed through the top slot" /></div>}
        {overlay && <img key={overlay} className="ct-layer overlay-layer" src={overlay} alt={view === "Mask" ? "Segmentation mask" : "CT segmentation overlay"} />}
        <div className="screen-top"><span>AXIAL · CT</span><span>{source ? "UPLOADED SLICE" : "ILLUSTRATIVE SLICE"}</span></div>
        <div className="screen-corner"><span className="screen-cross">+</span><span>{result ? view.toUpperCase() : "KIDNEY / ABDOMEN"}</span></div>
        {status === "analyzing" && <ScanLine reduced={reduced} />}
      </div>
    </div>
  );
}
