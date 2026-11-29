import { useEffect, useRef, useState } from "react";
import { config } from "@/shared/config";
import { useAnalysisMachine } from "./useAnalysisMachine";
import { useObjectUrl } from "./useObjectUrl";
import { useReducedMotion } from "./useReducedMotion";
import { useDragAndDrop } from "./useDragAndDrop";
import type { ViewMode } from "../types/analysis";
export function useWorkspace() {
  const [mock, setMock] = useState(config.useMock);
  const [view, setView] = useState<ViewMode>("Overlay");
  const machine = useAnalysisMachine(mock);
  const upload = "upload" in machine.state ? machine.state.upload : null;
  const source = useObjectUrl(upload?.file ?? null);
  const screenRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const dnd = useDragAndDrop(
    machine.busy,
    (next) => {
      setView("Overlay");
      machine.upload(next);
    },
    machine.dispatch,
  );
  // The direct viewer replaces the former physical slot metaphor.
  useEffect(() => {
    const next = { aligning: "ALIGNED", inserting: "INSERTED", locked: "LOCKED" } as const;
    const status = machine.state.status;
    if (status === "aligning" || status === "inserting" || status === "locked") machine.dispatch({ type: next[status] });
  }, [machine.state.status, machine.dispatch]);
  const reset = () => {
    machine.reset();
    setView("Overlay");
  };
  const toggleMock = (value: boolean) => {
    machine.reset();
    setMock(value);
  };
  const result = machine.state.status === "result" ? machine.state.result : null;
  const announcement =
    machine.state.status === "analyzing"
      ? "Analyzing"
      : machine.state.status === "error"
        ? machine.state.message
        : result
          ? `Result: ${result.predicted_class}, ${(result.confidence * 100).toFixed(1)} percent${mock ? ". Simulated result" : ""}`
          : ["validating", "aligning", "inserting", "locked"].includes(machine.state.status) ? "Image received" : "";
  return {
    ...machine,
    source,
    screenRef,
    slotRef,
    dnd,
    reduced,
    mock,
    toggleMock,
    view,
    setView,
    reset,
    result,
    announcement,
  };
}
