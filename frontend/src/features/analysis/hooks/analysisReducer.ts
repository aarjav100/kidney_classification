import type { AnalysisState, AnalysisEvent } from "../types/analysis";
export function analysisReducer(state: AnalysisState, event: AnalysisEvent): AnalysisState {
  if (event.type === "RESET") return { status: "idle" };
  switch (event.type) {
    case "DRAG_ENTER":
      return state.status === "idle" ? { status: "dragOver" } : state;
    case "DRAG_LEAVE":
      return state.status === "dragOver" ? { status: "idle" } : state;
    case "UPLOAD":
      return ["idle", "dragOver", "error", "result"].includes(state.status)
        ? { status: "validating", upload: event.upload }
        : state;
    case "VALID":
      return state.status === "validating" ? { status: "aligning", upload: state.upload } : state;
    case "ALIGNED":
      return state.status === "aligning" ? { status: "inserting", upload: state.upload } : state;
    case "INSERTED":
      return state.status === "inserting" ? { status: "locked", upload: state.upload } : state;
    case "LOCKED":
      return state.status === "locked" ? { status: "analyzing", upload: state.upload } : state;
    case "EJECT":
      return "upload" in state && state.upload && ["result", "error"].includes(state.status)
        ? { status: "ejecting", upload: state.upload } : state;
    case "SUCCESS":
      return state.status === "analyzing"
        ? { status: "result", upload: state.upload, result: event.result }
        : state;
    case "FAIL":
      return ["validating", "aligning", "inserting", "locked", "analyzing"].includes(state.status) && "upload" in state
        ? { status: "error", upload: event.invalid ? null : state.upload, message: event.message }
        : state;
    case "RETRY":
      return state.status === "error" && state.upload
        ? { status: "analyzing", upload: state.upload }
        : state;
    default:
      return state;
  }
}
