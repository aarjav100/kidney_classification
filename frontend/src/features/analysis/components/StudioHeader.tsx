import { memo, useEffect, useState } from "react";
import type { DiagnosticTab } from "./DiagnosticSidebar";

interface StudioHeaderProps {
  activeTab: DiagnosticTab;
  onSelectTab: (tab: DiagnosticTab) => void;
  onUploadClick?: () => void;
}

export const StudioHeader = memo(function StudioHeader({
  activeTab,
  onSelectTab,
  onUploadClick,
}: StudioHeaderProps) {
  const [userName, setUserName] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("renalscan_user");
      if (raw) {
        const parsed = JSON.parse(raw) as { name?: string; email?: string };
        setUserName(parsed.name || parsed.email || "Clinician");
      }
    } catch {
      setUserName(null);
    }
  }, []);

  const handleSignOut = () => {
    try {
      localStorage.removeItem("renalscan_user");
    } catch {
      // ignore
    }
    setUserName(null);
  };

  const tabs: { id: DiagnosticTab; label: string; icon: string; badge?: string }[] = [
    { id: "scan-and-inference", label: "Analyze Scan", icon: "vital_signs" },
    { id: "cohort-validation", label: "Validation", icon: "grid_view", badge: "96.6%" },
    { id: "model-benchmarks", label: "Benchmarks", icon: "analytics" },
    { id: "case-archive", label: "Archive", icon: "inventory_2" },
  ];

  return (
    <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-4 !mb-0">
      {/* Brand */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 flex items-center justify-center shadow-sm shadow-teal-600/20">
          <span className="material-symbols-outlined text-white text-[20px]">radiology</span>
        </div>
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className="text-base font-extrabold tracking-tight text-slate-900 leading-none">
              RenalScan
            </span>
            <span className="text-[10px] font-semibold text-teal-700 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded-md">
              AI
            </span>
          </div>
          <span className="text-[11px] text-slate-500 font-medium leading-none mt-1">
            Kidney CT analysis
          </span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <nav className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80 overflow-x-auto">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              type="button"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                active
                  ? "bg-white text-teal-800 shadow-xs border border-slate-200/80"
                  : "bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60"
              }`}
            >
              <span
                className={`material-symbols-outlined text-[16px] ${
                  active ? "text-teal-600" : "text-slate-400"
                }`}
              >
                {tab.icon}
              </span>
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-bold ${
                    active ? "bg-teal-50 text-teal-700" : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Right Status */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div
          className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-600"
          title="Active classification model"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          <span className="truncate max-w-[180px]">yeh hai jo hai ab aage dekte hai.keras</span>
        </div>

        {onUploadClick && (
          <button
            onClick={onUploadClick}
            type="button"
            className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-xs transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">upload_file</span>
            <span className="hidden sm:inline">Upload Scan</span>
          </button>
        )}

        {userName ? (
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg">
              {userName}
            </span>
            <button
              onClick={handleSignOut}
              type="button"
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
            >
              Sign Out
            </button>
          </div>
        ) : (
          <a
            href="/login"
            className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-xs transition-colors no-underline"
          >
            <span className="material-symbols-outlined text-[16px]">login</span>
            <span>Sign In</span>
          </a>
        )}
      </div>
    </header>
  );
});
