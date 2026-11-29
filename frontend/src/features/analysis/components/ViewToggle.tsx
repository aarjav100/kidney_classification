import { Button } from "@/shared/ui/Button";
import type { ViewMode } from "../types/analysis";
export function ViewToggle({
  view,
  onChange,
}: {
  view: ViewMode;
  onChange: (view: ViewMode) => void;
}) {
  return (
    <div className="view-toggle" role="group" aria-label="CT display mode">
      {(["Original", "Overlay", "Mask"] as const).map((mode) => (
        <Button
          key={mode}
          variant="ghost"
          size="sm"
          aria-pressed={view === mode}
          className={view === mode ? "view-active" : ""}
          onClick={() => onChange(mode)}
        >
          {mode}
        </Button>
      ))}
    </div>
  );
}
