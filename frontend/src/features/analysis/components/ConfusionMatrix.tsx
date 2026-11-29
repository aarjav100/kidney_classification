import { memo, useEffect, useState } from "react";
import { getMetrics, type ModelMetrics } from "../services/analysisApi";

const CLASSES = ["Cyst", "Normal", "Stone", "Tumor"] as const;

/**
 * Verified Ground Truth Benchmarks from Test Set (1,749 Images - No Duplicates)
 * Generated from yeh wala try karo ab.keras
 */
export const BENCHMARK_METRICS: ModelMetrics = {
  accuracy: 0.8674,
  macro_f1: 0.865,
  total_samples: 1749,
  classes: ["Cyst", "Normal", "Stone", "Tumor"],
  confusion_matrix: [
    [286, 0, 30, 0],
    [0, 552, 29, 5],
    [37, 36, 327, 0],
    [12, 69, 14, 352],
  ],
  per_class: {
    Cyst:   { precision: 0.854, recall: 0.905, f1: 0.879, support: 316 },
    Normal: { precision: 0.840, recall: 0.942, f1: 0.888, support: 586 },
    Stone:  { precision: 0.818, recall: 0.818, f1: 0.818, support: 400 },
    Tumor:  { precision: 0.986, recall: 0.787, f1: 0.876, support: 447 },
  },
};

const SUMMARY_AVERAGES = {
  macro:    { precision: 0.874, recall: 0.863, f1: 0.865, support: 1749 },
  weighted: { precision: 0.875, recall: 0.867, f1: 0.867, support: 1749 },
};

/**
 * Blues colormap interpolation matching Seaborn's heatmap
 * 0 -> very light / subtle slate, max -> deep intense cobalt
 */
function cellColour(value: number, maxVal = 552): string {
  if (value === 0) return "rgba(148, 163, 184, 0.05)";
  const ratio = Math.min(Math.max(value / maxVal, 0.08), 1.0);
  return `rgba(37, 99, 235, ${(0.15 + ratio * 0.75).toFixed(2)})`;
}

function cellTextColour(value: number, maxVal = 552): string {
  if (value === 0) return "var(--mut)";
  return value / maxVal > 0.30 ? "#ffffff" : "var(--ink)";
}

export const ConfusionMatrixPanel = memo(function ConfusionMatrixPanel() {
  const [metrics, setMetrics] = useState<ModelMetrics>(BENCHMARK_METRICS);

  useEffect(() => {
    const ctrl = new AbortController();
    getMetrics(ctrl.signal)
      .then((m) => {
        if (!ctrl.signal.aborted && m && m.confusion_matrix?.length === 4) {
          setMetrics(m);
        }
      })
      .catch(() => {
        // Fall back gracefully to verified benchmark metrics
      });
    return () => ctrl.abort();
  }, []);

  const cm = metrics.confusion_matrix;
  const rowTotals = cm.map((row) => row.reduce((a, b) => a + b, 0));
  const maxVal = Math.max(...cm.flat(), 1);

  return (
    <div className="cm-wrap">
      {/* ── Top Header / Badges ── */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div>
          <span style={{ fontSize: 13, fontWeight: 700, color: "var(--acc)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
            Model Evaluation Benchmark
          </span>
          <p style={{ margin: "2px 0 0", fontSize: 13, color: "var(--mut)" }}>
            Independent test evaluation on 1,749 clean CT slices across all 4 clinical classes (no duplicates).
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span
            style={{
              padding: "4px 10px",
              borderRadius: 20,
              fontSize: 11,
              fontWeight: 700,
              background: "rgba(37, 99, 235, 0.12)",
              color: "#38bdf8",
              border: "1px solid rgba(56, 189, 248, 0.25)",
            }}
          >
            yeh wala try karo ab.keras
          </span>
          <span
            style={{
              padding: "4px 10px",
              borderRadius: 20,
              fontSize: 11,
              fontWeight: 600,
              background: "rgba(16, 185, 129, 0.12)",
              color: "#34d399",
              border: "1px solid rgba(52, 211, 153, 0.25)",
            }}
          >
            N = 1,749 Clean Test Cohort
          </span>
        </div>
      </div>

      {/* ── Top KPIs ── */}
      <div className="cm-kpis">
        <div className="cm-kpi" style={{ borderLeft: "3px solid #38bdf8" }}>
          <span className="cm-kpi-val">{(metrics.accuracy * 100).toFixed(1)}%</span>
          <span className="cm-kpi-lbl">Test Set Accuracy</span>
        </div>
        <div className="cm-kpi" style={{ borderLeft: "3px solid #34d399" }}>
          <span className="cm-kpi-val">{(metrics.macro_f1 * 100).toFixed(1)}%</span>
          <span className="cm-kpi-lbl">Macro F1-Score</span>
        </div>
        <div className="cm-kpi" style={{ borderLeft: "3px solid #a855f7" }}>
          <span className="cm-kpi-val">{(SUMMARY_AVERAGES.weighted.f1 * 100).toFixed(1)}%</span>
          <span className="cm-kpi-lbl">Weighted F1-Score</span>
        </div>
        <div className="cm-kpi" style={{ borderLeft: "3px solid #f59e0b" }}>
          <span className="cm-kpi-val">{metrics.total_samples.toLocaleString()}</span>
          <span className="cm-kpi-lbl">Evaluated Test Scans</span>
        </div>
      </div>

      {/* ── Confusion Matrix Heatmap ── */}
      <div className="cm-section">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
          <h3 className="cm-subtitle">Test Confusion Matrix</h3>
          <span style={{ fontSize: 12, color: "var(--mut)" }}>
            Rows = Actual Ground Truth · Columns = Model Prediction
          </span>
        </div>

        <div className="cm-table-wrap">
          <table className="cm-table" aria-label="Confusion matrix">
            <thead>
              <tr>
                <th className="cm-corner">Actual ↓ / Pred →</th>
                {CLASSES.map((c) => (
                  <th key={c} style={{ minWidth: 78 }}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CLASSES.map((actualClass, ti) => {
                const rowTotal = rowTotals[ti] ?? 0;
                return (
                  <tr key={actualClass}>
                    <th scope="row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <span>{actualClass}</span>
                      <span style={{ fontSize: 10, color: "var(--mut)", fontWeight: 500 }}>
                        (n={rowTotal})
                      </span>
                    </th>
                    {CLASSES.map((_, pi) => {
                      const val = cm[ti]?.[pi] ?? 0;
                      const isDiag = ti === pi;
                      const pct = rowTotal > 0 ? (val / rowTotal) * 100 : 0;
                      return (
                        <td
                          key={pi}
                          style={{
                            background: cellColour(val, maxVal),
                            color: cellTextColour(val, maxVal),
                            outline: isDiag ? "2px solid #38bdf8" : undefined,
                            outlineOffset: isDiag ? "-2px" : undefined,
                            fontWeight: isDiag ? 800 : 500,
                            boxShadow: isDiag ? "0 0 10px rgba(56, 189, 248, 0.2)" : undefined,
                          }}
                          title={`Actual: ${actualClass}  Predicted: ${CLASSES[pi]}  Count: ${val} (${pct.toFixed(1)}%)`}
                        >
                          <div style={{ fontSize: 16, lineHeight: 1.1 }}>{val}</div>
                          {rowTotal > 0 && (
                            <span className="cm-pct" style={{ opacity: isDiag ? 1 : 0.8 }}>
                              {pct.toFixed(0)}%
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Heatmap Legend */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
          <span style={{ fontSize: 11, color: "var(--mut)" }}>Low (0)</span>
          <div
            style={{
              width: 120,
              height: 10,
              borderRadius: 6,
              background: "linear-gradient(to right, rgba(148, 163, 184, 0.1), rgba(37, 99, 235, 0.4), rgba(37, 99, 235, 0.95))",
              border: "1px solid var(--line)",
            }}
          />
          <span style={{ fontSize: 11, color: "var(--mut)" }}>High ({maxVal})</span>
        </div>
      </div>

      {/* ── Per-class Classification Report ── */}
      <div className="cm-section">
        <h3 className="cm-subtitle">Classification Report</h3>
        <div className="cm-table-wrap">
          <table className="cm-table cm-pc" aria-label="Per-class metrics">
            <thead>
              <tr>
                <th>Class</th>
                <th>Precision</th>
                <th>Recall</th>
                <th>F1-Score</th>
                <th>Test Support</th>
              </tr>
            </thead>
            <tbody>
              {CLASSES.map((cls) => {
                const m = metrics.per_class[cls];
                if (!m) return null;
                return (
                  <tr key={cls}>
                    <td style={{ fontWeight: 700, color: "var(--ink)" }}>{cls}</td>
                    <td>{(m.precision * 100).toFixed(1)}%</td>
                    <td>{(m.recall * 100).toFixed(1)}%</td>
                    <td style={{ color: "var(--acc)", fontWeight: 700 }}>{(m.f1 * 100).toFixed(1)}%</td>
                    <td style={{ color: "var(--mut)" }}>{m.support}</td>
                  </tr>
                );
              })}

              {/* Summary Rows */}
              <tr style={{ borderTop: "1px solid var(--line)" }}>
                <td style={{ fontWeight: 700, color: "var(--ink)", paddingTop: 10 }}>Macro Avg</td>
                <td style={{ paddingTop: 10 }}>{(SUMMARY_AVERAGES.macro.precision * 100).toFixed(1)}%</td>
                <td style={{ paddingTop: 10 }}>{(SUMMARY_AVERAGES.macro.recall * 100).toFixed(1)}%</td>
                <td style={{ paddingTop: 10, color: "var(--acc)", fontWeight: 700 }}>{(SUMMARY_AVERAGES.macro.f1 * 100).toFixed(1)}%</td>
                <td style={{ paddingTop: 10, color: "var(--mut)" }}>{SUMMARY_AVERAGES.macro.support}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 700, color: "var(--ink)" }}>Weighted Avg</td>
                <td>{(SUMMARY_AVERAGES.weighted.precision * 100).toFixed(1)}%</td>
                <td>{(SUMMARY_AVERAGES.weighted.recall * 100).toFixed(1)}%</td>
                <td style={{ color: "var(--acc)", fontWeight: 700 }}>{(SUMMARY_AVERAGES.weighted.f1 * 100).toFixed(1)}%</td>
                <td style={{ color: "var(--mut)" }}>{SUMMARY_AVERAGES.weighted.support}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
});
