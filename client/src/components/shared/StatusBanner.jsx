import { CheckCircle2, AlertTriangle, XCircle, Info } from 'lucide-react';

export function StatusBanner({ status, title, detail }) {
  const styles = {
    VALID: {
      wrap: 'bg-emerald-50 border-emerald-200 text-emerald-900',
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />,
    },
    CORRECTED: {
      wrap: 'bg-blue-50 border-blue-200 text-blue-900',
      icon: <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0" />,
    },
    ERROR_DETECTED: {
      wrap: 'bg-amber-50 border-amber-200 text-amber-900',
      icon: <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />,
    },
    DETECTED_UNCORRECTABLE: {
      wrap: 'bg-amber-50 border-amber-200 text-amber-900',
      icon: <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />,
    },
    MISCORRECTED: {
      wrap: 'bg-red-50 border-red-200 text-red-900',
      icon: <XCircle className="w-5 h-5 text-red-600 shrink-0" />,
    },
    UNCORRECTABLE: {
      wrap: 'bg-red-50 border-red-200 text-red-900',
      icon: <XCircle className="w-5 h-5 text-red-600 shrink-0" />,
    },
    UNDETECTED: {
      wrap: 'bg-red-50 border-red-200 text-red-900',
      icon: <XCircle className="w-5 h-5 text-red-600 shrink-0" />,
    },
    UNDETECTED_ERROR: {
      wrap: 'bg-red-50 border-red-200 text-red-900',
      icon: <XCircle className="w-5 h-5 text-red-600 shrink-0" />,
    },
  };

  const s = styles[status] || {
    wrap: 'bg-slate-50 border-slate-200 text-slate-800',
    icon: <Info className="w-5 h-5 text-slate-500 shrink-0" />,
  };

  return (
    <div className={`border rounded-xl p-4 flex items-start gap-3 ${s.wrap}`}>
      {s.icon}
      <div className="min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        {detail && <p className="text-xs mt-1 leading-relaxed opacity-90">{detail}</p>}
      </div>
    </div>
  );
}

export function MetricTile({ label, value, sub, tone = 'default' }) {
  const valueTone =
    tone === 'emerald'
      ? 'text-emerald-700'
      : tone === 'blue'
        ? 'text-blue-700'
        : tone === 'red'
          ? 'text-red-700'
          : tone === 'amber'
            ? 'text-amber-700'
            : 'text-slate-900';

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3.5">
      <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">{label}</div>
      <div className={`text-xl font-semibold font-mono-code mt-1 ${valueTone}`}>{value}</div>
      {sub && <div className="text-xs text-slate-500 mt-0.5">{sub}</div>}
    </div>
  );
}
