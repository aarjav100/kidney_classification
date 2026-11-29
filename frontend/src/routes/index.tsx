import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import type { DiagnosticTab } from "@/features/analysis/components/DiagnosticSidebar";
import { StudioHeader } from "@/features/analysis/components/StudioHeader";
import { ScanInferenceWorkstation } from "@/features/analysis/components/ScanInferenceWorkstation";
import { CohortValidationSuite } from "@/features/analysis/components/CohortValidationSuite";
import { ModelBenchmarksSuite } from "@/features/analysis/components/ModelBenchmarksSuite";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "RenalScan – Kidney CT Analysis" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      {
        name: "description",
        content:
          "The model checks for normal tissue, cysts, stones and tumors, shows where it looked, and compares itself against other models.",
      },
      { property: "og:title", content: "RenalScan – Kidney CT Analysis" },
      {
        property: "og:description",
        content:
          "Upload a CT slice. Get a prediction in seconds. The model checks for normal tissue, cysts, stones and tumors.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  staticData: { importedDocument: { html: { lang: "en" }, body: {} } },
  component: RenalScanPage,
});

export function RenalScanPage() {
  const [activeTab, setActiveTab] = useState<DiagnosticTab>("scan-and-inference");

  return (
      <div className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased selection:bg-teal-600 selection:text-white flex flex-col">
        <StudioHeader activeTab={activeTab} onSelectTab={setActiveTab} />

          <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6">
            {/* Clean Hero Bar */}
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-200/80">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight !m-0">
                  Upload a CT slice. Get a prediction in seconds.
                </h1>
                <p className="text-sm text-slate-500 mt-1 max-w-3xl">
                  The model checks for normal tissue, cysts, stones and tumors, shows where it looked, and compares itself against other models.
                </p>
              </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold">
                      4-Class Renal AI
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono font-semibold">
                      96.6% ACC
                    </span>
                  </div>
                </div>

                    {/* Active Tab View */}
                    {activeTab === "scan-and-inference" && (
                      <div className="flex flex-col gap-6">
                        <ScanInferenceWorkstation />

                            {/* Compact Model Comparison Strip */}
                            <section className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex flex-col gap-4">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div>
                                  <h2 className="text-sm font-bold text-slate-900">Model comparison</h2>
                                  <p className="text-xs text-slate-500">
                                    Evaluated on 1,749 clean non-contrast renal CT slices.
                                  </p>
                                </div>
                                <button
                                  onClick={() => setActiveTab("model-benchmarks")}
                                  className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-200 text-slate-700 hover:text-teal-800 text-xs font-semibold transition-colors flex items-center gap-1.5 self-start sm:self-auto"
                                  type="button"
                                >
                                  <span>View Benchmarks</span>
                                  <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                                </button>
                              </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                                    <span className="text-[11px] text-slate-500 block">Active Model</span>
                                    <span className="font-semibold text-slate-900 text-xs mt-0.5 block truncate font-mono">
                                      yeh hai jo hai ab aage dekte hai.keras
                                    </span>
                                  </div>
                                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                                        <span className="text-[11px] text-slate-500 block">Accuracy</span>
                                        <span className="font-bold text-teal-700 text-base font-mono mt-0.5 block">
                                          96.6%
                                        </span>
                                      </div>
                                          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                                            <span className="text-[11px] text-slate-500 block">F1-score</span>
                                            <span className="font-bold text-emerald-700 text-base font-mono mt-0.5 block">
                                              95.4%
                                            </span>
                                          </div>
                                          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                                            <span className="text-[11px] text-slate-500 block">Test Cohort</span>
                                            <span className="font-bold text-slate-900 text-base font-mono mt-0.5 block">
                                              1,749 slices
                                            </span>
                                          </div>
                                      </div>
                                    </section>
                                  </div>
        )}

                                    {activeTab === "cohort-validation" && <CohortValidationSuite />}

                                    {activeTab === "model-benchmarks" && <ModelBenchmarksSuite />}

                                    {activeTab === "case-archive" && (
                                      <section className="p-6 rounded-2xl bg-white border border-slate-200 shadow-2xs flex flex-col gap-4">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                                          <div>
                                            <h2 className="text-base font-bold text-slate-900">Recent Scan History</h2>
                                            <p className="text-xs text-slate-500 mt-0.5">
                                              Sample renal CT cases available for quick inspection.
                                            </p>
                                          </div>
                                          <button
                                            onClick={() => setActiveTab("scan-and-inference")}
                                            className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5 self-start sm:self-auto"
                                            type="button"
                                          >
                                            <span className="material-symbols-outlined text-[16px]">add</span>
                                            <span>New Scan Analysis</span>
                                          </button>
                                        </div>

                                  <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                      <thead>
                                        <tr className="text-slate-500 uppercase text-[10px] border-b border-slate-200">
                                          <th className="py-2.5 px-3 font-semibold">Case ID</th>
                                          <th className="py-2.5 px-3 font-semibold">Finding</th>
                                          <th className="py-2.5 px-3 font-semibold">Confidence</th>
                                          <th className="py-2.5 px-3 font-semibold">Notes</th>
                                          <th className="py-2.5 px-3 text-right font-semibold">Action</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                        <tr className="hover:bg-slate-50">
                                          <td className="py-3 px-3 font-mono font-semibold text-teal-800">#CT-4492</td>
                                          <td className="py-3 px-3">
                                            <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-semibold text-[11px]">
                                              Tumor
                                            </span>
                                          </td>
                                          <td className="py-3 px-3 font-mono font-semibold text-slate-900">98.2%</td>
                                          <td className="py-3 px-3 text-slate-600">Upper pole cortical mass</td>
                                          <td className="py-3 px-3 text-right">
                                            <button
                                              onClick={() => setActiveTab("scan-and-inference")}
                                              className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-[11px] font-semibold"
                                              type="button"
                                            >
                                              Open
                                            </button>
                                          </td>
                                        </tr>
                                        <tr className="hover:bg-slate-50">
                                          <td className="py-3 px-3 font-mono font-semibold text-teal-800">#CT-4489</td>
                                          <td className="py-3 px-3">
                                            <span className="px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 font-semibold text-[11px]">
                                              Cyst
                                            </span>
                                          </td>
                                          <td className="py-3 px-3 font-mono font-semibold text-slate-900">96.7%</td>
                                          <td className="py-3 px-3 text-slate-600">Simple cortical fluid cyst</td>
                                          <td className="py-3 px-3 text-right">
                                            <button
                                              onClick={() => setActiveTab("scan-and-inference")}
                                              className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-[11px] font-semibold"
                                              type="button"
                                            >
                                              Open
                                            </button>
                                          </td>
                                        </tr>
                                        <tr className="hover:bg-slate-50">
                                          <td className="py-3 px-3 font-mono font-semibold text-teal-800">#CT-4485</td>
                                          <td className="py-3 px-3">
                                            <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 font-semibold text-[11px]">
                                              Stone
                                            </span>
                                          </td>
                                          <td className="py-3 px-3 font-mono font-semibold text-slate-900">88.4%</td>
                                          <td className="py-3 px-3 text-slate-600">Left renal pelvic calculus</td>
                                          <td className="py-3 px-3 text-right">
                                            <button
                                              onClick={() => setActiveTab("scan-and-inference")}
                                              className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-[11px] font-semibold"
                                              type="button"
                                            >
                                              Open
                                            </button>
                                          </td>
                                        </tr>
                                        <tr className="hover:bg-slate-50">
                                          <td className="py-3 px-3 font-mono font-semibold text-teal-800">#CT-4480</td>
                                          <td className="py-3 px-3">
                                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold text-[11px]">
                                              Normal
                                            </span>
                                          </td>
                                          <td className="py-3 px-3 font-mono font-semibold text-slate-900">99.4%</td>
                                          <td className="py-3 px-3 text-slate-600">Bilateral parenchyma unremarkable</td>
                                          <td className="py-3 px-3 text-right">
                                            <button
                                              onClick={() => setActiveTab("scan-and-inference")}
                                              className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-[11px] font-semibold"
                                              type="button"
                                            >
                                              Open
                                            </button>
                                          </td>
                                        </tr>
                                      </tbody>
                                    </table>
                                  </div>
                                </section>
                              )}
                            </main>
                          </div>
                          );
}
