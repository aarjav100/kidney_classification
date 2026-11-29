import type { PredictionResponse } from "../types/analysis";
export const isLowConfidence = (confidence: number) => confidence < 0.7;
export function randomProbabilities(random = Math.random): PredictionResponse["probabilities"] {
  const weights = [random(), random(), random(), random()].map(value => Math.max(value, 0.001));
  const total = weights.reduce((sum, value) => sum + value, 0);
  const [Cyst = 0, Normal = 0, Stone = 0] = weights.map(value => value / total);
  return { Cyst, Normal, Stone, Tumor: 1 - Cyst - Normal - Stone };
}
export const summaries = {
  Normal: "No abnormal region classified in this slice.",
  Stone: "This slice was classified in the kidney stone category.",
  Cyst: "This slice was classified in the kidney cyst category.",
  Tumor: "This slice was classified in the kidney tumor category.",
};