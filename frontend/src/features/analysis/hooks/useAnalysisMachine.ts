import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { analysisReducer } from "./analysisReducer";
import { checkHealth, predict } from "../services/analysisApi";
import { validateFile } from "../utils/validateFile";
import { ANALYSIS_TIMING } from "../utils/timing";
import type { Upload, PredictionResponse } from "../types/analysis";
import { prepareDicom } from "../utils/dicom";
type Outcome = { result: PredictionResponse } | { message: string };
export function useAnalysisMachine(mock: boolean) {
  const [state, dispatch] = useReducer(analysisReducer, { status: "idle" });
  const [online, setOnline] = useState<boolean | null>(null);
  const requestId = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const pending = useRef<Promise<Outcome> | null>(null);
  const uploadLock = useRef(false);
  const busy = ["validating", "aligning", "inserting", "locked", "analyzing", "ejecting"].includes(state.status);
  useEffect(() => {
    const abort = new AbortController();
    setOnline(null);
    const check = () => void checkHealth(abort.signal, mock).then(value => {
      if (!abort.signal.aborted) setOnline(value);
    });
    check();
    const timer = setInterval(check, 30000);
    return () => { abort.abort(); clearInterval(timer); };
  }, [mock]);
  useEffect(() => {
    if (!busy) uploadLock.current = false;
    if (state.status !== "validating") return;
    const message = validateFile(state.upload.file);
    if (message) { dispatch({ type: "FAIL", message, invalid: true }); return; }
    let active = true;
    const decode = async () => {
      try {
        const file = /\.(dcm|dicom)$/i.test(state.upload.file.name) ? await prepareDicom(state.upload.file) : state.upload.file;
        const bitmap = await createImageBitmap(file);
        bitmap.close();
        if (active) dispatch({ type: "VALID" });
      } catch (error) {
        if (active) { controller.current?.abort(); dispatch({ type: "FAIL", message: /\.(dcm|dicom)$/i.test(state.upload.file.name) && error instanceof Error ? error.message : "This image cannot be opened. Please choose another PNG, JPG or BMP.", invalid: true }); }
      }
    };
    void decode();
    return () => { active = false; };
  }, [state, busy]);
  const startRequest = useCallback((file: File) => {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    const id = ++requestId.current;
    // Resolve errors into a held outcome: early failures cannot interrupt insertion.
    pending.current = predict(file, abort.signal, mock).then(result => {
      if (id === requestId.current && !abort.signal.aborted) setOnline(true);
      return { result };
    }).catch((error: unknown) => {
      if (id === requestId.current && !abort.signal.aborted) setOnline(false);
      return { message: error instanceof Error ? error.message : "Analysis failed. Please try again." };
    });
  }, [mock]);
  useEffect(() => {
    if (state.status !== "analyzing") return;
    let active = true;
    const id = requestId.current;
    let timer: ReturnType<typeof setTimeout>;
    const minimum = new Promise<void>(resolve => { timer = setTimeout(resolve, ANALYSIS_TIMING.minimumScan); });
    void Promise.all([pending.current, minimum]).then(([outcome]) => {
      if (!active || id !== requestId.current || !outcome) return;
      if ("result" in outcome) dispatch({ type: "SUCCESS", result: outcome.result });
      else dispatch({ type: "FAIL", message: outcome.message });
    });
    return () => { active = false; clearTimeout(timer); };
  }, [state]);
  useEffect(() => () => { controller.current?.abort(); requestId.current++; }, []);
  const upload = useCallback((next: Upload) => {
    if (uploadLock.current || busy) return;
    uploadLock.current = true;
    if (!validateFile(next.file)) startRequest(next.file);
    dispatch({ type: "UPLOAD", upload: next });
  }, [busy, startRequest]);
  const retry = () => {
    if (state.status !== "error" || !state.upload || uploadLock.current) return;
    uploadLock.current = true;
    startRequest(state.upload.file);
    dispatch({ type: "RETRY" });
  };
  const reset = useCallback(() => {
    controller.current?.abort(); requestId.current++; pending.current = null;
    uploadLock.current = false; dispatch({ type: "RESET" });
  }, []);
  return { state, dispatch, upload, reset, retry, busy, online };
}
