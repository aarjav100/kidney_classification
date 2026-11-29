import { CLASSES } from "@/shared/constants";
import { percent } from "../utils/formatters";
import type { PredictionResponse } from "../types/analysis";
export function ProbabilityBars({
  probabilities,
}: {
  probabilities: PredictionResponse["probabilities"];
}) {
  return (
    <div className="probability-list">
      {[...CLASSES].sort((a, b) => probabilities[b] - probabilities[a]).map((name, i) => (
        <div key={name} className={`probability class-${name.toLowerCase()} ${i === 0 ? "top-probability" : ""}`}>
          <div className="flex justify-between text-sm">
            <span>{name}</span>
            <span className="font-mono text-xs">{percent(probabilities[name])}</span>
          </div>
          <div
            className="probability-track"
            role="meter"
            aria-label={`${name} probability`}
            aria-valuenow={probabilities[name] * 100}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="probability-fill"
              style={{ width: percent(probabilities[name]), animationDelay: `${i * 80}ms` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
