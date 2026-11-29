import type { RefObject } from "react";
export function FlyingGhost({
  source,
  ghostRef,
}: {
  source: string;
  ghostRef: RefObject<HTMLImageElement | null>;
}) {
  return (
    <img
      ref={ghostRef}
      className="flying-ghost"
      src={source}
      alt="CT image moving into the monitor"
      width={120}
      height={120}
      data-testid="flying-ghost"
    />
  );
}
