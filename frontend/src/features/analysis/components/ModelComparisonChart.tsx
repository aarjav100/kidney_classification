import { memo } from "react";

const models: [string, number, number][] = [
  ["Custom CNN", 91.2, 90.4],
  ["SVM + HOG", 84.5, 83.1],
  ["ResNet50", 95.8, 95.3],
  ["DenseNet121", 96.4, 96.0],
  ["EfficientNet-B0", 97.3, 97.0],
  ["ViT-B/16", 98.1, 97.8],
];

export const ModelComparisonChart = memo(function ModelComparisonChart() {
  const W = 720;
  const H = 280;
  const b = 230;
  const x0 = 40;
  const g = (W - x0) / models.length;

  return (
    <svg
      id="chart"
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      style={{ minWidth: 560 }}
      role="img"
      aria-label="Accuracy and F1 for six models"
    >
      {[60, 70, 80, 90, 100].map((v) => {
        const y = b - ((v - 60) / 40) * 200;
        return (
          <g key={v}>
            <line x1={x0} x2={W} y1={y} y2={y} stroke="var(--line)" />
            <text x={x0 - 8} y={y + 4} textAnchor="end">
              {v}
            </text>
          </g>
        );
      })}
      {models.map((m, i) => {
        const cx = x0 + g * i + g / 2;
        return (
          <g key={m[0]}>
            {([
              [1, "var(--acc)", cx - 24],
              [2, "var(--acc2)", cx + 2],
            ] as const).map(([k, c, x]) => {
              const val = m[k];
              const hh = ((val - 60) / 40) * 200;
              return (
                <g key={k}>
                  <rect x={x} width="22" rx="5" fill={c} y={b - hh} height={hh}>
                    <animate
                      attributeName="y"
                      from={String(b)}
                      to={String(b - hh)}
                      dur=".9s"
                      begin={`${i * 0.1}s`}
                      fill="freeze"
                    />
                    <animate
                      attributeName="height"
                      from="0"
                      to={String(hh)}
                      dur=".9s"
                      begin={`${i * 0.1}s`}
                      fill="freeze"
                    />
                  </rect>
                  <text x={x + 11} y={b - hh - 5} textAnchor="middle">
                    {val}
                  </text>
                </g>
              );
            })}
            <text
              x={cx}
              y={b + 20}
              textAnchor="middle"
              style={i === models.length - 1 ? { fill: "var(--ink)", fontWeight: 800 } : undefined}
            >
              {m[0]}
            </text>
          </g>
        );
      })}
    </svg>
  );
});

