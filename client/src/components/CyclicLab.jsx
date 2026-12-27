import { useEffect, useState } from 'react';
import { Save, RotateCcw, CheckCircle2 } from 'lucide-react';
import { api } from '../api';
import { BitStrip } from './shared/BitStrip';
import { MetricTile, StatusBanner } from './shared/StatusBanner';

export default function CyclicLab({ onSaved, notify }) {
  const [presets, setPresets] = useState([]);
  const [presetId, setPresetId] = useState('cyclic_7_4');
  const [messageBits, setMessageBits] = useState('1011');
  const [errorPositions, setErrorPositions] = useState([]);
  const [shiftAmount, setShiftAmount] = useState(2);
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .cyclicPresets()
      .then((d) => setPresets(d.presets || []))
      .catch((e) => notify(e.message, 'error'));
  }, []);

  useEffect(() => {
    const p = presets.find((x) => x.id === presetId);
    if (p && messageBits.length !== p.k) {
      setMessageBits('1' + '0'.repeat(Math.max(0, p.k - 2)) + (p.k > 1 ? '1' : ''));
      setErrorPositions([]);
      setShiftAmount(1);
    }
  }, [presetId, presets]);

  useEffect(() => {
    const p = presets.find((x) => x.id === presetId);
    if (p && messageBits.length !== p.k) return;
    let active = true;
    api
      .cyclicSimulate({ presetId, messageBits, errorPositions, shiftAmount })
      .then((res) => active && setResult(res))
      .catch((e) => notify(e.message, 'error'));
    return () => {
      active = false;
    };
  }, [presetId, messageBits, errorPositions, shiftAmount, presets]);

  const toggleMsg = (idx) => {
    const arr = messageBits.split('');
    arr[idx] = arr[idx] === '1' ? '0' : '1';
    setMessageBits(arr.join(''));
  };

  const toggleErr = (idx) => {
    setErrorPositions((prev) =>
      prev.includes(idx) ? prev.filter((p) => p !== idx) : [...prev, idx].sort((a, b) => a - b)
    );
  };

  const handleSave = async () => {
    if (!result) return;
    setSaving(true);
    try {
      await api.saveExperiment({
        title: `${result.preset.name} · s(x)=${result.syndromePoly}`,
        module: 'Cyclic',
        algebraicStructure: result.ringLabel,
        status: result.status,
        parameters: { presetId, messageBits, errorPositions, shiftAmount },
        metrics: {
          codeRate: Number((result.preset.k / result.preset.n).toFixed(4)),
          errorsInjected: errorPositions.length,
          errorsCorrected: 0,
          recoveredCorrectly: result.isValid,
        },
        summary: `g(x)=${result.generatorPoly}, c(x)=${result.codewordPoly}, s(x)=${result.syndromePoly}`,
        resultSnapshot: {
          codewordBits: result.codewordBits,
          receivedBits: result.receivedBits,
          syndromeBits: result.syndromeBits,
        },
      });
      notify('Saved Cyclic Code experiment to MongoDB');
      onSaved?.();
    } catch (e) {
      notify(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-serif-math text-2xl font-semibold text-slate-900">
            Cyclic &amp; BCH Codes
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Principal ideals <span className="font-mono-code text-blue-700">⟨g(x)⟩</span> in the quotient ring{' '}
            <span className="font-mono-code text-blue-700">F₂[x] / (xⁿ − 1)</span>.
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving || !result}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium transition cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? 'Saving...' : 'Save to MongoDB'}
        </button>
      </div>

      {/* Preset Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {presets.map((p) => (
          <button
            key={p.id}
            onClick={() => setPresetId(p.id)}
            className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
              presetId === p.id
                ? 'bg-blue-50 border-blue-400 text-blue-950'
                : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
            }`}
          >
            <div className="text-xs font-semibold">{p.name}</div>
            <div className="font-mono-code text-[11px] text-blue-700 mt-1">g(x) = {p.generatorPoly}</div>
            <div className="text-[11px] text-slate-500 mt-1">
              n={p.n}, k={p.k}, r={p.n - p.k}
            </div>
          </button>
        ))}
      </div>

      {result && (
        <>
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  1. Message Polynomial m(x) ({result.preset.k} bits)
                </div>
                <BitStrip bits={result.messageBits} onToggle={toggleMsg} size="sm" />
                <div className="font-mono-code text-xs text-slate-600 mt-2">
                  m(x) = <span className="text-slate-900 font-medium">{result.messagePoly}</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    2. Received r(x) = c(x) + e(x) (click to flip)
                  </span>
                  <button
                    onClick={() => setErrorPositions([])}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                </div>
                <BitStrip
                  bits={result.receivedBits}
                  errorPositions={result.errorPositions}
                  dataLength={result.preset.k}
                  onToggle={toggleErr}
                  size="sm"
                />
                <div className="font-mono-code text-xs text-slate-600 mt-2">
                  s(x) = r(x) mod g(x) ={' '}
                  <span className={result.isValid ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
                    {result.syndromePoly}
                  </span>
                </div>
              </div>
            </div>

            <StatusBanner
              status={result.status}
              title={
                result.isValid
                  ? `Zero Syndrome — r(x) belongs to ideal ⟨${result.generatorPoly}⟩`
                  : `Non-Zero Syndrome s(x) = ${result.syndromePoly} — Transmission error detected`
              }
              detail={`Parity-check identity: g(x)·h(x) = x^${result.preset.n} − 1 with h(x) = ${result.parityCheckPoly}. Verified c(x)·h(x) ≡ 0 mod (x^${result.preset.n} − 1): ${result.chModXnMinus1IsZero ? 'TRUE' : 'FALSE'}.`}
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <MetricTile label="Quotient Ring" value={`x^${result.preset.n}−1`} sub="Over F₂[x]" tone="blue" />
              <MetricTile label="Generator g(x)" value={result.generatorBits} sub={result.generatorPoly} />
              <MetricTile label="Check h(x)" value={result.parityCheckBits} sub={result.parityCheckPoly} />
              <MetricTile label="Syndrome Rem" value={result.syndromeBits} sub={result.syndromePoly} tone={result.isValid ? 'emerald' : 'red'} />
            </div>
          </div>

          {/* Division Trace + Cyclic Shift Verification */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <h4 className="text-sm font-semibold text-slate-900 mb-1">
                Polynomial Long Division Trace (Encoding)
              </h4>
              <p className="text-xs text-slate-500 mb-3">
                Computing x^{result.preset.r}·m(x) mod g(x) over GF(2)
              </p>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {result.encodingSteps.length === 0 ? (
                  <div className="text-xs text-slate-500 p-3 bg-slate-50 rounded-lg">
                    Remainder is already 0 — no XOR steps required.
                  </div>
                ) : (
                  result.encodingSteps.map((s, i) => (
                    <div key={i} className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-mono-code text-xs">
                      <div className="text-[10px] text-slate-500 mb-1">Step {i + 1} · shift index {s.position}</div>
                      <div className="text-slate-700">{s.before}</div>
                      <div className="text-blue-700">⊕ {s.xorWith}</div>
                      <div className="border-t border-slate-300 mt-1 pt-1 font-semibold text-slate-900">{s.after}</div>
                    </div>
                  ))
                )}
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-200 text-xs font-mono-code text-slate-700">
                Parity r(x) = <strong>{result.parityBits}</strong> ({result.parityPoly})
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">Cyclic Shift Ideal Closure</h4>
                  <p className="text-xs text-slate-500">Every rotation xˢ·c(x) mod (xⁿ−1) ∈ ⟨g(x)⟩</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  All {result.preset.n} valid
                </span>
              </div>
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1 font-mono-code text-xs">
                {result.allCyclicShifts.map((sh) => (
                  <div
                    key={sh.shift}
                    className={`flex items-center justify-between px-3 py-1.5 rounded-lg border ${
                      sh.shift === shiftAmount % result.preset.n
                        ? 'bg-blue-50 border-blue-300 text-blue-900'
                        : 'bg-slate-50/70 border-slate-100 text-slate-700'
                    }`}
                  >
                    <span>x^{sh.shift}·c(x)</span>
                    <span className="tracking-wider">{sh.bits}</span>
                    <span className="text-emerald-700 text-[11px] font-sans font-medium">
                      {sh.valid ? '∈ ⟨g(x)⟩' : '✗'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
