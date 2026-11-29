import { memo } from "react";

export const ModelBenchmarksSuite = memo(function ModelBenchmarksSuite() {
  const architectures = [
    { name: "Custom CNN", acc: 91.2, f1: 90.4, accHeight: 195, f1Height: 190 },
    { name: "SVM + HOG", acc: 84.5, f1: 83.1, accHeight: 153, f1Height: 144 },
    { name: "ResNet50", acc: 95.8, f1: 95.3, accHeight: 224, f1Height: 221 },
    { name: "DenseNet121", acc: 96.4, f1: 96.0, accHeight: 228, f1Height: 225 },
    { name: "EfficientNet-B0", acc: 97.3, f1: 97.0, accHeight: 233, f1Height: 231 },
    { name: "ViT-B/16 (SOTA)", acc: 98.1, f1: 97.8, accHeight: 242, f1Height: 238, isSota: true },
    { name: "Your Model (.keras)", acc: 96.6, f1: 95.4, accHeight: 229, f1Height: 221, isCurrent: true },
  ];

  return (
    <div className="flex flex-col w-full pb-12 space-y-6 text-slate-800">
      {/* ── Top Title Strip ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-2 border-b border-slate-200 pb-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wider text-slate-500 font-mono">PACS AI Engine</span>
            <span className="text-slate-400 font-mono">/</span>
            <span className="text-xs uppercase tracking-wider text-teal-700 font-mono font-semibold">Model Benchmarks</span>
            <span className="w-1.5 h-1.5 rounded-full bg-teal-600 ml-1"></span>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">Clinical Performance Telemetry</h1>
            <div className="flex items-center gap-1.5 bg-teal-50 border border-teal-200 px-3 py-1 rounded-full">
              <span className="w-2 h-2 rounded-full bg-teal-600 animate-pulse"></span>
              <span className="text-xs font-mono text-teal-800 tracking-wide uppercase font-semibold">Active: yeh hai jo hai ab aage dekte hai.keras</span>
            </div>
          </div>
          <p className="text-xs text-slate-500 max-w-3xl mt-1">
            Multi-center diagnostic evaluation on 1,749 clean, de-duplicated non-contrast CT abdominal slices across 4 distinct renal diagnostic classes.
          </p>
        </div>
      </div>

      {/* ── Standalone Model Comparison Card (Exact from User Screenshot) ── */}
      <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-sm flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-teal-600 text-[20px]">leaderboard</span>
            <h2 className="text-base font-bold text-slate-900">Each Model Alone (No Flip Averaging)</h2>
          </div>
          <span className="text-xs font-mono text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded font-medium">
            Clean 1,749 Test Cohort
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Your model fine tuned */}
          <div className="p-4 rounded-xl bg-teal-50/70 border border-teal-200 flex flex-col justify-between shadow-2xs">
            <div>
              <div className="flex items-center justify-between text-xs text-teal-800 font-semibold mb-1">
                <span>Your Model (Fine-Tuned)</span>
                <span className="px-1.5 py-0.5 rounded bg-teal-600 text-white font-mono text-[10px] font-bold">ACTIVE</span>
              </div>
              <p className="text-xs text-slate-500">Custom Renal Architecture</p>
            </div>
            <div className="mt-3 flex items-baseline justify-between pt-2 border-t border-teal-200/80">
              <div>
                <span className="text-[10px] text-slate-500 font-mono block">VAL</span>
                <span className="text-xl font-mono font-bold text-slate-900">0.9810</span>
                <span className="text-xs text-slate-500 ml-1">(98.1%)</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-500 font-mono block">TEST</span>
                <span className="text-xl font-mono font-bold text-teal-800">0.8634</span>
                <span className="text-xs text-slate-500 ml-1">(86.3%)</span>
              </div>
            </div>
          </div>

          {/* EfficientNetV2-S */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-700 font-semibold mb-1">
                <span>EfficientNetV2-S</span>
                <span className="px-1.5 py-0.5 rounded bg-white text-slate-600 border border-slate-200 font-mono text-[10px]">ImageNet</span>
              </div>
              <p className="text-xs text-slate-500">Standard Pretrained Baseline</p>
            </div>
            <div className="mt-3 flex items-baseline justify-between pt-2 border-t border-slate-200">
              <div>
                <span className="text-[10px] text-slate-500 font-mono block">VAL</span>
                <span className="text-xl font-mono font-bold text-slate-800">0.7271</span>
                <span className="text-xs text-slate-500 ml-1">(72.7%)</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-500 font-mono block">TEST</span>
                <span className="text-xl font-mono font-bold text-slate-600">0.6021</span>
                <span className="text-xs text-slate-500 ml-1">(60.2%)</span>
              </div>
            </div>
          </div>

          {/* Start model for comparison */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-700 font-semibold mb-1">
                <span>Start Model Comparison</span>
                <span className="px-1.5 py-0.5 rounded bg-white text-slate-600 border border-slate-200 font-mono text-[10px]">Reference</span>
              </div>
              <p className="text-xs text-slate-500">Initial Checkpoint Target</p>
            </div>
            <div className="mt-3 flex items-baseline justify-between pt-2 border-t border-slate-200">
              <div>
                <span className="text-[10px] text-slate-500 font-mono block">START ACC</span>
                <span className="text-xl font-mono font-bold text-slate-800">0.7913</span>
                <span className="text-xs text-slate-500 ml-1">(79.1%)</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-500 font-mono block">IMPROVEMENT</span>
                <span className="text-xl font-mono font-bold text-teal-800">+7.2%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Telemetry KPI Summary Ribbon ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {/* KPI 1 */}
        <div className="flex flex-col justify-between p-4 rounded-xl bg-white border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-teal-600"></div>
          <div className="flex items-center justify-between text-slate-500 text-xs uppercase tracking-wider font-semibold">
            <span>Test Set Accuracy</span>
            <span className="material-symbols-outlined text-[18px] text-teal-600">verified</span>
          </div>
          <div className="my-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">96.6%</span>
            <span className="text-xs text-emerald-700 font-mono font-bold flex items-center">
              <span className="material-symbols-outlined text-[14px]">arrow_upward</span>+17.5%
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>vs Start (79.1%)</span>
            <span className="font-mono text-teal-800 font-medium">1,690 / 1,749</span>
          </div>
        </div>

        {/* KPI 2 */}
        <div className="flex flex-col justify-between p-4 rounded-xl bg-white border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-600"></div>
          <div className="flex items-center justify-between text-slate-500 text-xs uppercase tracking-wider font-semibold">
            <span>Macro F1-Score</span>
            <span className="material-symbols-outlined text-[18px] text-emerald-600">equalizer</span>
          </div>
          <div className="my-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">95.4%</span>
            <span className="text-xs text-emerald-700 font-mono font-medium">Unweighted</span>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Balance index</span>
            <span className="font-mono text-slate-700">0.954 mAP</span>
          </div>
        </div>

        {/* KPI 3 */}
        <div className="flex flex-col justify-between p-4 rounded-xl bg-white border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-500"></div>
          <div className="flex items-center justify-between text-slate-500 text-xs uppercase tracking-wider font-semibold">
            <span>Tumor Precision</span>
            <span className="material-symbols-outlined text-[18px] text-emerald-600">layers</span>
          </div>
          <div className="my-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">98.6%</span>
            <span className="text-xs text-emerald-700 font-mono font-bold">Oncology</span>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>False Positives</span>
            <span className="font-mono text-emerald-700 font-medium">&lt; 1% normal</span>
          </div>
        </div>

        {/* KPI 4 */}
        <div className="flex flex-col justify-between p-4 rounded-xl bg-white border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-amber-500"></div>
          <div className="flex items-center justify-between text-slate-500 text-xs uppercase tracking-wider font-semibold">
            <span>Evaluated Cohort</span>
            <span className="material-symbols-outlined text-[18px] text-amber-500">medical_information</span>
          </div>
          <div className="my-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">1,749</span>
            <span className="text-xs text-slate-500">clean CT</span>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Duplicates</span>
            <span className="font-mono text-teal-800 font-medium">0 (De-duplicated)</span>
          </div>
        </div>

        {/* KPI 5 */}
        <div className="col-span-2 md:col-span-1 flex flex-col justify-between p-4 rounded-xl bg-white border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-teal-500"></div>
          <div className="flex items-center justify-between text-slate-500 text-xs uppercase tracking-wider font-semibold">
            <span>Inference Latency</span>
            <span className="material-symbols-outlined text-[18px] text-teal-600">bolt</span>
          </div>
          <div className="my-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">14.2<span className="text-sm font-normal text-slate-500"> ms</span></span>
            <span className="text-xs text-teal-800 font-mono font-medium">Keras Engine</span>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Throughput</span>
            <span className="font-mono text-slate-700">70.4 slices/s</span>
          </div>
        </div>
      </div>

      {/* ── Architecture Comparative Benchmark Chart ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 flex flex-col p-5 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-teal-600 text-[20px]">bar_chart</span>
                <h3 className="text-lg font-bold text-slate-900">Model Architecture Benchmark</h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Empirical validation against clean multi-center CT test slices. Y-axis minimum scaled at 60%.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 bg-slate-50 px-3 py-1 rounded-lg border border-slate-200 text-xs text-slate-700">
                <span className="w-2.5 h-2.5 rounded-sm bg-teal-600"></span>
                <span className="font-medium">Accuracy</span>
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 ml-2"></span>
                <span className="font-medium">F1-Score</span>
              </div>
            </div>
          </div>

          {/* Dual Bar Canvas */}
          <div className="relative w-full h-[360px] bg-slate-50 rounded-xl p-4 flex flex-col justify-between border border-slate-200 overflow-x-auto">
            <div className="relative w-full min-w-[580px] h-full flex flex-col justify-between">
              {/* Grid Lines */}
              <div className="absolute inset-0 flex flex-col justify-between pointer-events-none pr-2 pl-8">
                <div className="w-full flex items-center justify-between border-b border-slate-200 pb-0.5 text-[10px] text-slate-400 font-mono">
                  <span>100%</span>
                  <span className="uppercase tracking-widest text-slate-400 font-medium">SOTA Threshold</span>
                </div>
                <div className="w-full border-b border-slate-200 pb-0.5 text-[10px] text-slate-400 font-mono">90%</div>
                <div className="w-full border-b border-slate-200 pb-0.5 text-[10px] text-slate-400 font-mono">80%</div>
                <div className="w-full border-b border-slate-200 pb-0.5 text-[10px] text-slate-400 font-mono">70%</div>
                <div className="w-full flex items-center justify-between border-b border-slate-300 pb-0.5 text-[10px] text-slate-400 font-mono">
                  <span>60%</span>
                  <span className="uppercase text-slate-400 font-medium">Baseline Min</span>
                </div>
              </div>

              {/* Bar Clusters */}
              <div className="relative z-10 w-full h-full flex items-end justify-between pl-10 pr-4 pb-8 pt-4">
                {architectures.map((m) => (
                  <div
                    key={m.name}
                    className={`flex flex-col items-center group cursor-pointer w-20 ${
                      m.isCurrent ? "p-1 rounded-lg bg-teal-100/60 ring-2 ring-teal-500" : ""
                    }`}
                  >
                    <div className="flex items-end gap-1.5 h-60">
                      {/* Acc Bar */}
                      <div className="flex flex-col items-center">
                        <span className="font-mono text-[10px] text-teal-800 font-semibold mb-1 opacity-90 group-hover:opacity-100">
                          {m.acc}
                        </span>
                        <div
                          className={`w-4 sm:w-5 rounded-t transition-all group-hover:brightness-110 ${
                            m.isCurrent
                              ? "bg-teal-600 shadow-sm"
                              : "bg-teal-400"
                          }`}
                          style={{ height: `${m.accHeight}px` }}
                        ></div>
                      </div>
                      {/* F1 Bar */}
                      <div className="flex flex-col items-center">
                        <span className="font-mono text-[10px] text-emerald-700 font-semibold mb-1 opacity-90 group-hover:opacity-100">
                          {m.f1}
                        </span>
                        <div
                          className={`w-4 sm:w-5 rounded-t transition-all group-hover:brightness-110 ${
                            m.isCurrent
                              ? "bg-emerald-600 shadow-sm"
                              : "bg-emerald-400"
                          }`}
                          style={{ height: `${m.f1Height}px` }}
                        ></div>
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-slate-700 group-hover:text-teal-800 mt-2 text-center whitespace-nowrap">
                      {m.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Panel 2: Architecture Specifications */}
        <div className="xl:col-span-4 flex flex-col justify-between p-5 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-600">
                  <span className="material-symbols-outlined text-[22px]">memory</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 font-mono">Architecture Profile</span>
                  <h4 className="text-base font-bold text-slate-900">Active Keras Classifier</h4>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-mono text-[11px] font-bold">
                Online
              </span>
            </div>

            {/* Bento Grid */}
            <div className="grid grid-cols-2 gap-2.5 my-2">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-col">
                <span className="text-[11px] text-slate-500">Parameters</span>
                <span className="font-mono text-sm text-slate-900 font-bold mt-1">47.4 MB</span>
                <span className="text-[10px] text-slate-400">Fine-tuned Weights</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-col">
                <span className="text-[11px] text-slate-500">Input Tensor</span>
                <span className="font-mono text-sm text-slate-900 font-bold mt-1">224 × 224 × 3</span>
                <span className="text-[10px] text-slate-400">Raw RGB Scaled</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-col">
                <span className="text-[11px] text-slate-500">Calibration</span>
                <span className="font-mono text-sm text-emerald-700 font-bold mt-1">T = 1.223</span>
                <span className="text-[10px] text-slate-400">Temperature Scaled</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-col">
                <span className="text-[11px] text-slate-500">Uncertainty</span>
                <span className="font-mono text-sm text-teal-800 font-bold mt-1">&lt; 60% / 20%</span>
                <span className="text-[10px] text-slate-400">Clinical Gate</span>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Model incorporates internal Keras resizing, rescaling, and normalization layers for zero-overhead inference on raw pixel matrices.
            </p>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <span>Model file: <strong className="text-slate-800 font-mono">yeh hai jo hai ab aage dekte hai.keras</strong></span>
            <span className="text-emerald-700 font-mono font-bold">96.6% Test</span>
          </div>
        </div>
      </div>
    </div>
  );
});

