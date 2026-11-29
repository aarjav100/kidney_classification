import { ImageUp, Upload, X, FileImage, RefreshCw } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import type { useDragAndDrop } from "../hooks/useDragAndDrop";
export function DropZone({ dnd, busy, highlighted, fileName, source, fileSize, reset }: {
  dnd: ReturnType<typeof useDragAndDrop>; busy: boolean; highlighted: boolean; fileName: string | null;
  source?: string | null; fileSize?: number; reset?: () => void;
}) {
  return <div ref={dnd.dropRef} className={`drop-zone ${highlighted ? "drop-highlight" : ""} ${fileName ? "file-selected" : ""}`} role="button" tabIndex={busy ? -1 : 0} aria-label="Upload CT image" aria-disabled={busy} onKeyDown={dnd.keyDown} onClick={dnd.browse} onDragEnter={dnd.dragEnter} onDragLeave={dnd.dragLeave} onDragOver={event => event.preventDefault()} onDrop={dnd.drop} data-testid="drop-zone">
    <input ref={dnd.inputRef} type="file" className="sr-only" tabIndex={-1} aria-label="Choose CT image" accept=".png,.jpg,.jpeg,.bmp,.dcm,.dicom,image/png,image/jpeg,image/bmp,application/dicom" disabled={busy} onChange={event => dnd.select(event.target.files?.[0])} />
    {fileName ? <><div className="file-thumbnail">{source ? <img src={source} alt="Selected slice thumbnail" /> : <FileImage />}</div><div className="file-info"><p>{fileName}</p><span>{((fileSize ?? 0) / 1024 / 1024).toFixed(2)} MB · {busy ? "Processing" : "Ready"}</span></div><Button variant="ghost" size="icon" disabled={busy} title="Remove image" aria-label="Remove image" onClick={event => { event.stopPropagation(); reset?.(); }}><X /></Button><Button variant="outline" className="replace-button" disabled={busy} onClick={event => { event.stopPropagation(); dnd.browse(); }}><RefreshCw />Replace image</Button></> : <><div className="drop-icon"><ImageUp className="size-6" /></div><div className="min-w-0"><p className="font-semibold text-sm">{highlighted ? "Release to upload your slice" : "Drop your CT scan here"}</p><p className="mt-1 text-xs text-muted-foreground">JPG, PNG, BMP, DICOM · Up to 10 MB</p></div><Button variant="outline" disabled={busy} onClick={event => { event.stopPropagation(); dnd.browse(); }} className="browse-button"><Upload />Browse image</Button></>}
  </div>;
}
