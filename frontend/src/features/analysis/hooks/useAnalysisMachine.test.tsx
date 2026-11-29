import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAnalysisMachine } from "./useAnalysisMachine";
import { predict } from "../services/analysisApi";
import { ANALYSIS_TIMING } from "../utils/timing";
vi.mock("../services/analysisApi", () => ({ checkHealth: vi.fn().mockResolvedValue(true), predict: vi.fn() }));
const result = { predicted_class: "Normal", confidence: .94, probabilities: { Cyst: .02, Normal: .94, Stone: .02, Tumor: .02 }, mask_coverage_percent: 6, mask_png: "data:image/png;base64,AA==", overlay_png: "data:image/png;base64,AA==" } as const;
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.clearAllMocks(); });
describe("slot analysis timing", () => {
  it("uses 500 ms alignment, 3000 ms insertion and 800 ms ejection", () => {
    expect(ANALYSIS_TIMING.align).toBe(500); expect(ANALYSIS_TIMING.insert).toBe(3000); expect(ANALYSIS_TIMING.eject).toBe(800);
  });
  it("starts prediction at upload, holds early results, and scans for 1200 ms", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ close: vi.fn() }));
    vi.mocked(predict).mockResolvedValue(result);
    const { result: hook } = renderHook(() => useAnalysisMachine(false));
    act(() => hook.current.upload({ file: new File(["image"], "ct.png", { type: "image/png" }), origin: { x: 10, y: 20 } }));
    expect(predict).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(hook.current.state.status).toBe("aligning"));
    vi.useFakeTimers();
    act(() => hook.current.dispatch({ type: "ALIGNED" }));
    expect(hook.current.state.status).toBe("inserting");
    act(() => hook.current.dispatch({ type: "INSERTED" }));
    expect(hook.current.state.status).toBe("locked");
    act(() => hook.current.dispatch({ type: "LOCKED" }));
    await act(async () => { await vi.advanceTimersByTimeAsync(1199); });
    expect(hook.current.state.status).toBe("analyzing");
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(hook.current.state.status).toBe("result");
  });
  it("aborts reset requests and ignores their late responses", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ close: vi.fn() }));
    let finish: ((value: typeof result) => void) | undefined;
    vi.mocked(predict).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    const { result: hook } = renderHook(() => useAnalysisMachine(false));
    act(() => hook.current.upload({ file: new File(["image"], "ct.png"), origin: { x: 0, y: 0 } }));
    const signal = vi.mocked(predict).mock.calls[0]?.[1];
    act(() => hook.current.reset());
    expect(signal?.aborted).toBe(true);
    await act(async () => finish?.(result));
    expect(hook.current.state.status).toBe("idle");
  });
});