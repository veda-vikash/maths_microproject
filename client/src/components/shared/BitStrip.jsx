export function BitStrip({ bits, labels = [], errorPositions = [], correctedIndex = null, onToggle, size = 'md', dataLength = null }) {
  const errSet = new Set(errorPositions);
  const chars = typeof bits === 'string' ? bits.split('') : bits;
  const sizeCls =
    size === 'sm'
      ? 'w-7 h-8 text-xs'
      : size === 'lg'
        ? 'w-11 h-12 text-base'
        : 'w-9 h-10 text-sm';

  return (
    <div className="flex flex-wrap gap-1.5 items-end">
      {chars.map((bit, idx) => {
        const isErr = errSet.has(idx);
        const isCorrected = correctedIndex === idx;
        const isParity = dataLength !== null && idx >= dataLength;
        let cls = 'bg-white border-slate-300 text-slate-900 hover:border-blue-500';
        if (isCorrected) {
          cls = 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-2 ring-emerald-200';
        } else if (isErr) {
          cls = 'bg-red-50 border-red-500 text-red-700 ring-2 ring-red-100';
        } else if (isParity) {
          cls = 'bg-blue-50/70 border-blue-300 text-blue-900 hover:border-blue-600';
        }
        return (
          <div key={idx} className="flex flex-col items-center gap-1">
            {labels[idx] && (
              <span className="text-[10px] font-medium text-slate-500">{labels[idx]}</span>
            )}
            <button
              type="button"
              disabled={!onToggle}
              onClick={() => onToggle?.(idx)}
              title={onToggle ? `Click to flip bit ${idx + 1}` : `Bit ${idx + 1}`}
              className={`${sizeCls} rounded-md border font-mono-code font-semibold transition flex items-center justify-center ${cls} ${
                onToggle ? 'cursor-pointer active:scale-95' : 'cursor-default'
              }`}
            >
              {bit}
            </button>
            <span className="text-[10px] font-mono-code text-slate-400">{idx + 1}</span>
          </div>
        );
      })}
    </div>
  );
}
