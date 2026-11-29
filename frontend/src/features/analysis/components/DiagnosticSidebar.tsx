import { memo } from "react";

export type DiagnosticTab = "scan-and-inference" | "cohort-validation" | "model-benchmarks" | "pacs-case-archive";

interface DiagnosticSidebarProps {
  activeTab: DiagnosticTab;
  onSelectTab: (tab: DiagnosticTab) => void;
}

export const DiagnosticSidebar = memo(function DiagnosticSidebar({
  activeTab,
  onSelectTab,
}: DiagnosticSidebarProps) {
  const navItems: { id: DiagnosticTab; label: string; icon: string }[] = [
    { id: "scan-and-inference", label: "Scan & Inference", icon: "vital_signs" },
    { id: "cohort-validation", label: "Cohort Validation", icon: "grid_view" },
    { id: "model-benchmarks", label: "Model Benchmarks", icon: "analytics" },
    { id: "pacs-case-archive", label: "PACS Case Archive", icon: "inventory_2" },
  ];

  return (
    <aside className="fixed left-0 top-0 h-full w-64 lg:w-72 bg-[#0B0F19]/95 backdrop-blur-xl border-r border-white/[0.07] z-50 flex flex-col justify-between shadow-[4px_0_24px_rgba(0,0,0,0.5)]">
      <div className="flex flex-col">
        {/* Top Header */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/[0.06] bg-[#060911]/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-indigo-600 to-indigo-900 border border-indigo-400/30 flex items-center justify-center shadow-[0_0_14px_rgba(99,102,241,0.4)]">
              <span className="material-symbols-outlined text-white text-[22px]">radiology</span>
            </div>
            <div className="flex flex-col">
              <span className="logo text-lg font-bold tracking-tight text-white leading-none">RenalScan</span>
              <span className="tag text-[10px] text-indigo-300 tracking-wider uppercase mt-1 font-semibold font-mono">
                Kidney CT analysis
              </span>
            </div>
          </div>
          <span className="flex h-2.5 w-2.5 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-indigo-500 shadow-[0_0_8px_#6366f1]"></span>
          </span>
        </div>

        {/* Node Status Pill */}
        <div className="px-5 pt-4 pb-2">
          <div className="px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.06] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-indigo-300 text-[16px]">domain</span>
              <span className="text-xs text-slate-300 font-medium">Ward 4 · Nephro PACS</span>
            </div>
            <span className="font-mono text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded font-bold">
              ONLINE
            </span>
          </div>
        </div>

        {/* Section Label */}
        <div className="px-5 py-2">
          <span className="text-[10px] text-slate-400 uppercase tracking-widest px-1 font-mono">Diagnostic Suites</span>
        </div>

        {/* Nav Items */}
        <nav className="flex flex-col gap-1.5 px-4">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                  isActive
                    ? "bg-gradient-to-r from-indigo-600 to-indigo-700 text-white font-bold shadow-[0_0_18px_rgba(99,102,241,0.35)] border border-indigo-400/30"
                    : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-200"
                }`}
                type="button"
              >
                <span className={`material-symbols-outlined text-[20px] ${isActive ? "text-indigo-200" : "text-slate-400"}`}>
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Profile Info */}
      <div className="p-4 border-t border-white/[0.06] bg-[#060911]/40 flex flex-col gap-3">
        <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.06] flex flex-col gap-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Cohort Metric</span>
            <span className="text-indigo-300 font-semibold font-mono text-[11px]">v2.4-PACS</span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-lg font-bold text-white font-mono">1,749</span>
            <span className="text-xs text-slate-400">Test Slices</span>
          </div>
        </div>

        <div className="flex items-center gap-3 px-1 py-1">
          <div className="w-8 h-8 rounded-full bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-indigo-300 text-[18px]">person</span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-semibold text-slate-200 truncate">Dr. E. Thorne, MD</span>
            <span className="text-[11px] text-slate-400 truncate">Lead Radiologist</span>
          </div>
        </div>
      </div>
    </aside>
  );
});
