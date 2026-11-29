export function ScanLine({ reduced }: { reduced: boolean }) {
  return (
    <div className="scan-effect" aria-hidden>
      {!reduced && <div className="scan-line" />}
      <span className="scan-label">Analyzing…</span>
    </div>
  );
}
