export function MatrixCard({ title, subtitle, matrix, rowLabels, colLabels, highlightCol = null, highlightRow = null, accent = 'blue' }) {
  const colHighlightCls = accent === 'red' ? 'bg-red-50 text-red-700 font-bold' : 'bg-blue-50 text-blue-800 font-bold';
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <div className="mb-3">
        <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      <div className="overflow-x-auto">
        <table className="border-collapse font-mono-code text-xs">
          {colLabels && (
            <thead>
              <tr>
                {rowLabels && <th className="pr-2 pb-1.5" />}
                {colLabels.map((lbl, c) => (
                  <th
                    key={c}
                    className={`px-2 pb-1.5 text-center font-medium ${
                      highlightCol === c ? 'text-blue-700' : 'text-slate-400'
                    }`}
                  >
                    {lbl}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {matrix.map((row, r) => (
              <tr key={r}>
                {rowLabels && (
                  <td
                    className={`pr-2.5 py-1 text-right font-medium ${
                      highlightRow === r ? 'text-blue-700' : 'text-slate-400'
                    }`}
                  >
                    {rowLabels[r]}
                  </td>
                )}
                {row.map((cell, c) => {
                  const active = highlightCol === c || highlightRow === r;
                  const leftBorder = c === 0 ? 'border-l-2 border-slate-400' : '';
                  const rightBorder = c === row.length - 1 ? 'border-r-2 border-slate-400' : '';
                  return (
                    <td
                      key={c}
                      className={`px-2.5 py-1 text-center transition ${leftBorder} ${rightBorder} ${
                        active ? colHighlightCls : cell === 1 ? 'text-slate-900 font-semibold' : 'text-slate-400'
                      }`}
                    >
                      {cell}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
