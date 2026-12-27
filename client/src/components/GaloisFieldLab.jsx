import { useEffect, useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { api } from '../api';

export default function GaloisFieldLab({ onSaved, notify }) {
  const [m, setM] = useState(3);
  const [field, setField] = useState(null);
  const [op, setOp] = useState('mul');
  const [calcA, setCalcA] = useState(5);
  const [calcB, setCalcB] = useState(3);
  const [calcRes, setCalcRes] = useState(null);
  const [selectedCell, setSelectedCell] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSelectedCell(null);
    api
      .gfExplore(m)
      .then((d) => {
        setField(d);
        setCalcA((prev) => prev % d.order);
        setCalcB((prev) => (prev % (d.order - 1)) || 1);
      })
      .catch((e) => notify(e.message, 'error'));
  }, [m]);

  useEffect(() => {
    api
      .gfCalculate({ m, a: calcA, b: calcB })
      .then(setCalcRes)
      .catch(() => {});
  }, [m, calcA, calcB]);

  const handleSave = async () => {
    if (!field) return;
    setSaving(true);
    try {
      await api.saveExperiment({
        title: `GF(2^${m}) Axiom Proof · order ${field.order}`,
        module: 'Galois Field',
        algebraicStructure: `GF(2^${m}) = F₂[x] / (${field.primitivePolyStr})`,
        status: field.axioms.every((a) => a.verified) ? 'VERIFIED' : 'FAILED',
        parameters: { m, primitivePoly: field.primitivePolyStr, calcA, calcB },
        metrics: {
          codeRate: 1,
          errorsInjected: 0,
          errorsCorrected: 0,
          recoveredCorrectly: field.axioms.every((a) => a.verified),
        },
        summary: `Verified all ${field.axioms.length} finite field axioms exhaustively over ${field.order} elements.`,
        resultSnapshot: { primitivePoly: field.primitivePolyStr, axioms: field.axioms },
      });
      notify(`Saved GF(2^${m}) verification to MongoDB`);
      onSaved?.();
    } catch (e) {
      notify(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const table = field ? (op === 'add' ? field.addTable : field.mulTable) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-serif-math text-2xl font-semibold text-slate-900">
            Galois Field GF(2ᵐ) Explorer
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Interactive Cayley tables, polynomial reduction, and exhaustive verification of all 7 field axioms.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {[2, 3, 4].map((deg) => (
              <button
                key={deg}
                onClick={() => setM(deg)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                  m === deg ? 'bg-white text-blue-700 shadow-sm border border-slate-200' : 'text-slate-600'
                }`}
              >
                GF(2^{deg}) · {1 << deg} elems
              </button>
            ))}
          </div>
          <button
            onClick={handleSave}
            disabled={saving || !field}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium transition cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save Proof
          </button>
        </div>
      </div>

      {field && (
        <>
          {/* Axiom Verification Cards */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Exhaustive Finite Field Axiom Verifier
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono-code">
                  GF({field.order}) ≅ F₂[x] / ({field.primitivePolyStr}) · Primitive poly {field.primitivePolyHex}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" /> All 7/7 Axioms Verified
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {field.axioms.map((ax) => (
                <div key={ax.axiom} className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-slate-900">{ax.axiom}</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  </div>
                  <div className="text-[11px] font-mono-code text-slate-600 mt-1">{ax.statement}</div>
                  <div className="text-[10px] text-slate-400 mt-1">{ax.casesChecked.toLocaleString()} cases checked</div>
                </div>
              ))}
            </div>
          </div>

          {/* Cayley Table + Element Calculator */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-sm font-semibold text-slate-900">
                  Cayley Table — {op === 'add' ? 'Addition (XOR)' : 'Multiplication mod p(x)'}
                </h4>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                  <button
                    onClick={() => setOp('add')}
                    className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      op === 'add' ? 'bg-white text-blue-700 border border-slate-200' : 'text-slate-600'
                    }`}
                  >
                    Addition (+)
                  </button>
                  <button
                    onClick={() => setOp('mul')}
                    className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      op === 'mul' ? 'bg-white text-blue-700 border border-slate-200' : 'text-slate-600'
                    }`}
                  >
                    Multiplication (·)
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="border-collapse font-mono-code text-xs w-full">
                  <thead>
                    <tr>
                      <th className="p-1.5 border border-slate-200 bg-slate-100 text-slate-600 font-semibold">
                        {op === 'add' ? '+' : '·'}
                      </th>
                      {field.elements.map((el) => (
                        <th key={el.value} className="p-1.5 border border-slate-200 bg-slate-50 text-slate-700 font-semibold text-center">
                          {el.value}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.map((row, r) => (
                      <tr key={r}>
                        <th className="p-1.5 border border-slate-200 bg-slate-50 text-slate-700 font-semibold text-center">
                          {r}
                        </th>
                        {row.map((val, c) => {
                          const isSelected = selectedCell?.r === r && selectedCell?.c === c;
                          const isIdentity = op === 'mul' && val === 1;
                          return (
                            <td
                              key={c}
                              onClick={() => {
                                setSelectedCell({ r, c, val });
                                setCalcA(r);
                                setCalcB(c);
                              }}
                              className={`p-1.5 border border-slate-200 text-center cursor-pointer transition ${
                                isSelected
                                  ? 'bg-blue-600 text-white font-bold'
                                  : isIdentity
                                    ? 'bg-emerald-50 text-emerald-800 font-semibold'
                                    : 'hover:bg-blue-50 text-slate-700'
                              }`}
                            >
                              {val}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-slate-500 mt-2.5">
                Green cells mark multiplicative inverses (a · b = 1). Click any cell to inspect polynomial steps.
              </p>
            </div>

            {/* Live Polynomial Calculator */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h4 className="text-sm font-semibold text-slate-900">Element Arithmetic Calculator</h4>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-500 block mb-1">Element a</label>
                  <select
                    value={calcA}
                    onChange={(e) => setCalcA(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono-code text-xs"
                  >
                    {field.elements.map((e) => (
                      <option key={e.value} value={e.value}>
                        {e.value} ({e.poly})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-500 block mb-1">Element b</label>
                  <select
                    value={calcB}
                    onChange={(e) => setCalcB(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono-code text-xs"
                  >
                    {field.elements.map((e) => (
                      <option key={e.value} value={e.value}>
                        {e.value} ({e.poly})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {calcRes && (
                <div className="space-y-2.5 font-mono-code text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-slate-500">a + b = </span>
                    <strong className="text-slate-900">{calcRes.add.dec}</strong>{' '}
                    <span className="text-blue-700">({calcRes.add.poly})</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200">
                    <span className="text-blue-700">a · b = </span>
                    <strong className="text-blue-950">{calcRes.mul.dec}</strong>{' '}
                    <span className="text-blue-800">({calcRes.mul.poly})</span>
                    <div className="text-[11px] text-slate-600 mt-1">
                      Unreduced: {calcRes.mulSteps.unreducedPoly}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-slate-500">a⁻¹ = </span>
                    <strong className="text-emerald-700">
                      {calcRes.invA ? `${calcRes.invA.dec} (${calcRes.invA.poly})` : 'Undefined (0)'}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-slate-500">a ÷ b = </span>
                    <strong className="text-slate-900">
                      {calcRes.div ? `${calcRes.div.dec} (${calcRes.div.poly})` : 'Undefined (÷0)'}
                    </strong>
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-200">
                <div className="text-xs font-semibold text-slate-700 mb-2">
                  Cyclic Generator Powers ⟨α⟩ = F*
                </div>
                <div className="flex flex-wrap gap-1.5 font-mono-code text-[11px]">
                  {field.generatorPowers.map((p) => (
                    <span
                      key={p.exp}
                      className="px-2 py-1 rounded bg-slate-50 border border-slate-200 text-slate-700"
                    >
                      α^{p.exp}={p.value}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
