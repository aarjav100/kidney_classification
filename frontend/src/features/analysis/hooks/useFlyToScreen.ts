import { useEffect, useRef, type RefObject } from "react";
import type { AnalysisEvent, AnalysisState, Point } from "../types/analysis";
import { ANALYSIS_TIMING } from "../utils/timing";
export function useFlyToScreen(
  status: AnalysisState["status"], source: string | null, origin: Point | null,
  slotRef: RefObject<HTMLDivElement | null>, screenRef: RefObject<HTMLDivElement | null>,
  reduced: boolean, dispatch: (event: AnalysisEvent) => void,
) {
  const ghostRef = useRef<HTMLImageElement>(null);
  const feedRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const slot = slotRef.current;
    const screen = screenRef.current;
    if (!source || !slot || !screen) return;
    let animation: Animation | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    const run = () => {
      animation?.cancel();
      if (timer) clearTimeout(timer);
      const target = screen.getBoundingClientRect();
      const opening = slot.getBoundingClientRect();
      const ghost = ghostRef.current;
      const feed = feedRef.current;
      const done = (type: AnalysisEvent["type"]) => {
        if (!disposed) dispatch({ type } as AnalysisEvent);
      };
      if (status === "locked") {
        timer = setTimeout(() => done("LOCKED"), reduced ? 100 : ANALYSIS_TIMING.lock);
        return;
      }
      if (reduced) {
        const next = status === "aligning" ? "ALIGNED" : status === "inserting" ? "INSERTED" : status === "ejecting" ? "RESET" : null;
        if (next) timer = setTimeout(() => done(next), 100);
        return;
      }
      if (status === "aligning" && ghost && origin) {
        const width = opening.width;
        const height = target.height;
        ghost.style.width = `${width}px`;
        ghost.style.height = `${height}px`;
        animation = ghost.animate([
          { transform: `translate(${origin.x - width / 2}px, ${origin.y - height / 2}px) scale(.3)`, opacity: .8 },
          { transform: `translate(${opening.left}px, ${opening.top - height}px) scale(1)`, opacity: 1 },
        ], { duration: ANALYSIS_TIMING.align, easing: "cubic-bezier(.22,.8,.2,1)", fill: "forwards" });
        animation.onfinish = () => done("ALIGNED");
      } else if ((status === "inserting" || status === "ejecting") && feed) {
        const eject = status === "ejecting";
        const frames = [{ transform: "translateY(-100%)" }, { transform: "translateY(0)" }];
        animation = feed.animate(eject ? frames.reverse() : frames, {
          duration: eject ? ANALYSIS_TIMING.eject : ANALYSIS_TIMING.insert,
          easing: "ease-in-out", fill: "forwards",
        });
        animation.onfinish = () => done(eject ? "RESET" : "INSERTED");
      }
    };
    run();
    // Restart against current geometry rather than leaving a ghost over the bezel.
    const resize = new ResizeObserver(run);
    resize.observe(screen);
    window.addEventListener("scroll", run, { passive: true });
    return () => {
      disposed = true; resize.disconnect(); window.removeEventListener("scroll", run);
      if (timer) clearTimeout(timer);
      if (animation) { animation.onfinish = null; animation.cancel(); }
    };
  }, [status, source, origin, slotRef, screenRef, reduced, dispatch]);
  return { ghostRef, feedRef };
}
