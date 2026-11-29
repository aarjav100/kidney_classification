import type { Point } from "../types/analysis";
export function center(rect: Pick<DOMRect, "left" | "top" | "width" | "height">): Point {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}
