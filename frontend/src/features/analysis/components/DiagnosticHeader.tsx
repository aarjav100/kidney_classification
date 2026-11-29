import { memo } from "react";

interface DiagnosticHeaderProps {
  onSearchChange?: (val: string) => void;
}

export const DiagnosticHeader = memo(function DiagnosticHeader({ onSearchChange }: DiagnosticHeaderProps) {
  return (
    <header className="fixed top-0 left-64 lg:left-72 right-0 h-16 bg-[#0B0F19]/85 backdrop-blur-xl border-b border-white/[0.07] z-40 flex items-center justify-between px-6 lg:px-8 shadow-[0_4px_20px_rgba(0,0,0,0.3)]">
      <div className="flex items-center gap-4 flex-1 max-w-xl">
        <div className="relative w-full">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">
            search
          </span>
          <input
            onChange={(e) => onSearchChange?.(e.target.value)}
            className="w-full h-9 pl-9 pr-4 rounded-lg bg-[#111827] border border-white/[0.08] text-slate-100 text-xs placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all font-sans"
            placeholder="Search DICOM UID, Accession ID, Patient MRN, or Scan series..."
            type="text"
          />
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded bg-[#111827] border border-white/[0.06] text-xs">
          <span className="material-symbols-outlined text-indigo-400 text-[16px]">network_check</span>
          <span className="text-slate-300 font-mono text-[11px]">PACS Node: 10.24.0.8:104</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            aria-label="Notifications"
            className="w-8 h-8 rounded-lg bg-[#111827] border border-white/[0.06] flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors relative"
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">notifications</span>
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 absolute top-2 right-2 shadow-[0_0_6px_#818cf8]"></span>
          </button>
          <button
            aria-label="Telemetry Diagnostics"
            className="w-8 h-8 rounded-lg bg-[#111827] border border-white/[0.06] flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">tune</span>
          </button>
        </div>

        <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow-[0_0_10px_rgba(99,102,241,0.5)] border border-indigo-400/40 text-xs font-bold">
          <span className="material-symbols-outlined text-[18px]">person</span>
        </div>
      </div>
    </header>
  );
});

