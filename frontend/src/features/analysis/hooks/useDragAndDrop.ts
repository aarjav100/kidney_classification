import { useRef, type DragEvent, type KeyboardEvent } from "react";
import type { Upload, AnalysisEvent } from "../types/analysis";
import { center } from "../utils/geometry";
export function useDragAndDrop(
  busy: boolean,
  upload: (upload: Upload) => void,
  dispatch: (event: AnalysisEvent) => void,
) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const depth = useRef(0);
  const browse = () => {
    if (!busy) inputRef.current?.click();
  };
  const dragEnter = (event: DragEvent) => {
    event.preventDefault();
    if (busy) return;
    depth.current++;
    dispatch({ type: "DRAG_ENTER" });
  };
  const dragLeave = (event: DragEvent) => {
    event.preventDefault();
    depth.current = Math.max(0, depth.current - 1);
    if (!depth.current) dispatch({ type: "DRAG_LEAVE" });
  };
  const drop = (event: DragEvent) => {
    event.preventDefault();
    depth.current = 0;
    const file = event.dataTransfer.files[0];
    if (!busy && file) upload({ file, origin: { x: event.clientX, y: event.clientY } });
    else dispatch({ type: "DRAG_LEAVE" });
  };
  const select = (file: File | undefined) => {
    if (file && dropRef.current && !busy)
      upload({ file, origin: center(dropRef.current.getBoundingClientRect()) });
    if (inputRef.current) inputRef.current.value = "";
  };
  const keyDown = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      browse();
    }
  };
  return { inputRef, dropRef, browse, dragEnter, dragLeave, drop, select, keyDown };
}
