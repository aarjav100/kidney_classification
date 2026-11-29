import { describe, expect, it } from "vitest";
import { isLowConfidence, randomProbabilities } from "./resultRules";
describe("result rules", () => {
  it("warns below 70 percent, not at 70 percent", () => {
    expect(isLowConfidence(0.699)).toBe(true);
    expect(isLowConfidence(0.7)).toBe(false);
  });
  it("random class probabilities sum to 100 percent", () => {
    const values = [0.1, 0.3, 0.8, 0.2]; let index = 0;
    const probabilities = randomProbabilities(() => values[index++] ?? 0);
    expect(Object.values(probabilities).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(probabilities.Stone).toBeGreaterThan(probabilities.Normal);
  });
});