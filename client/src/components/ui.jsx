import { useEffect } from "react";
import { Loader2, X } from "lucide-react";
import { RIBA_STAGES, STATUS_STYLES } from "../utils/constants";

export function Spinner({ label = "Loading..." }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
      <Loader2 className="h-4 w-4 animate-spin" /> {label}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      {Icon && <Icon className="mb-3 h-8 w-8 text-slate-400" />}
      <p className="font-medium text-slate-800">{title}</p>
      {text && <p className="mt-1 max-w-md text-sm text-slate-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function MetricCard({ label, value, hint }) {
  return (
    <div className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function StatusBadge({ status }) {
  return <span className={`badge ${STATUS_STYLES[status] || "bg-slate-100 text-slate-700"}`}>{status}</span>;
}

export function StageBadge({ stage }) {
  const s = RIBA_STAGES[stage];
  return (
    <span className="badge bg-brand-50 text-brand-800 ring-1 ring-brand-200">
      Stage {stage}
      {s ? ` · ${s.short}` : ""}
    </span>
  );
}

/** Eight segments for RIBA stages 0-7; clickable when onSelect is given */
export function StageBar({ current, onSelect, selected }) {
  return (
    <div>
      <div className="grid grid-cols-8 gap-1">
        {RIBA_STAGES.map((s) => {
          const reached = s.no <= current;
          const isSel = selected === s.no;
          return (
            <button
              key={s.no}
              type="button"
              disabled={!onSelect}
              onClick={() => onSelect && onSelect(s.no)}
              title={`Stage ${s.no}: ${s.name}`}
              className={`h-2 rounded-full transition ${reached ? "bg-brand-600" : "bg-slate-200"} ${
                isSel ? "ring-2 ring-brand-300 ring-offset-1" : ""
              } ${onSelect ? "cursor-pointer hover:opacity-80" : "cursor-default"}`}
            />
          );
        })}
      </div>
      <div className="mt-1.5 grid grid-cols-8 gap-1 text-center text-[11px] text-slate-500">
        {RIBA_STAGES.map((s) => (
          <span key={s.no} className={s.no === current ? "font-semibold text-brand-800" : ""}>
            {s.no}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Modal({ open, title, onClose, children, footer, wide }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 pt-16">
      <div className={`card w-full ${wide ? "max-w-2xl" : "max-w-lg"} shadow-xl`}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-base">{title}</h2>
          <button type="button" className="btn-ghost p-1.5" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

/** Right-side panel */
export function Drawer({ open, title, onClose, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/30" onClick={onClose}>
      <div
        className="h-full w-full max-w-md overflow-y-auto bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5">
          <h2 className="text-base">{title}</h2>
          <button type="button" className="btn-ghost p-1.5" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="mb-5 flex gap-1 border-b border-slate-200">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          onClick={() => onChange(t.value)}
          className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
            value === t.value
              ? "border-brand-700 text-brand-800"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
