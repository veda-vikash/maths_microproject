import { useEffect, useState } from 'react';
import { Save, Zap, RotateCcw } from 'lucide-react';
import { api } from '../api';
import { MetricTile, StatusBanner } from './shared/StatusBanner';

export default function CrcLab({ onSaved, notify }) {
  const [standards, setStandards] = useState([]);
  const [standard, setStandard] = useState('CRC-8');
  const [inputMode, setInputMode] = useState('text');
  const [payload, setPayload] = useState('ALGEBRA');
  const [flipPositions, setFlipPositions] = useState([]);
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .crcStandards()
      .then((d) => setStandards(d.standards || []))
      .catch((e) => notify(e.message, 'error'));
  }, []);

  useEffect(() => {
    if (!payload.trim()) return;
    let active = true;
    const t = setTimeout(() => {
      api
        .crcCompute({ standard, payload, inputMode, flipPositions })
        .then((res) => active && setResult(res))
        .catch(() => {});
    }, 120);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [standard, payload, inputMode, flipPositions]);

  const toggleBit = (idx) => {
    setFlipPositions((prev) =>
      prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx].sort((a, b) => a - b)
    );
  };

  const injectBurst = () => {
    if (!result) return;
    const len = Math.min(result.width, Math.max(2, Math.floor(result.width / 2)));
    const start = Math.min(4, Math.max(0, result.frameLength - len));
    setFlipPositions(Array.from({ length: len }, (_, i) => start + i));
  };

  const handleSave = async () => {
    if (!result) return;
    setSaving(true);
    try {
      await api.saveExperiment({
        title: `${result.standard} · "${payload.slice(0, 18)}" (${result.crcHex})`,
        module: 'CRC',
        algebraicStructure: `Polynomial Ring F₂[x] (deg ${result.width})`,
        status: result.status,
        parameters: { standard, inputMode, payload, flipPositions },
        metrics: {
          codeRate: Number((result.dataBitCount / result.frameLength).toFixed(4)),
          errorsInjected: result.errorsInjected,
          errorsCorrected: 0,
          recoveredCorrectly: result.isValid,
        },
        summary: `CRC=${result.crcHex}, rx remainder=${result.receiverRemainderHex}, burst=${result.burstLength}b`,
        resultSnapshot: {
          crcHex: result.crcHex,
          receiverRemainderHex: result.receiverRemainderHex,
          burstLength: result.burstLength,
        },
      });
      notify('Saved CRC check to MongoDB');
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
            Cyclic Redundancy Check (CRC)
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Real polynomial division <span className="font-mono-code text-blue-700">xʳ·M(x) mod g(x)</span> over
            GF(2) with interactive burst-error injection.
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

      {/* Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">CRC Standard Polynomial</label>
            <select
              value={standard}
              onChange={(e) => {
                setStandard(e.target.value);
                setFlipPositions([]);
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
            >
              {standards.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.width}-bit)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Input Encoding</label>
            <div className="flex rounded-lg border border-slate-300 overflow-hidden">
              {['text', 'hex', 'binary'].map((mode) => (
                <button
                  key={mode}
                  onClick={() => {
                    setInputMode(mode);
                    setFlipPositions([]);
                    if (mode === 'text') setPayload('ALGEBRA');
                    if (mode === 'hex') setPayload('4D415448');
                    if (mode === 'binary') setPayload('11010011101100');
                  }}
                  className={`flex-1 py-2 text-xs font-medium capitalize transition cursor-pointer ${
                    inputMode === mode ? 'bg-blue-700 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Payload Message</label>
            <input
              type="text"
              value={payload}
              onChange={(e) => {
                setPayload(e.target.value);
                setFlipPositions([]);
              }}
              placeholder="Enter text, hex, or binary..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono-code text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
            />
          </div>
        </div>

        {result && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <MetricTile label="Computed CRC" value={result.crcHex} sub={`${result.width}-bit remainder`} tone="blue" />
              <MetricTile
                label="Receiver Remainder"
                value={result.receiverRemainderHex}
                sub={result.isValid ? 'Zero (Clean)' : 'Non-zero (Error!)'}
                tone={result.isValid ? 'emerald' : 'red'}
              />
              <MetricTile
                label="Errors / Burst Len"
                value={`${result.errorsInjected} / ${result.burstLength}b`}
                sub={result.guaranteedBurstDetection ? '≤ deg(g): Guaranteed ✓' : `Capable up to ${result.width}b`}
              />
              <MetricTile label="Frame Size" value={`${result.frameLength}b`} sub={`${result.dataBitCount} data + ${result.width} CRC`} />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Transmitted Frame (click any bit to flip — blue = CRC parity)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={injectBurst}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-medium cursor-pointer"
                  >
                    <Zap className="w-3 h-3" /> Inject Burst
                  </button>
                  <button
                    onClick={() => setFlipPositions([])}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 text-xs font-medium cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Clear
                  </button>
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap gap-1 font-mono-code text-xs max-h-40 overflow-y-auto">
                {result.receivedBits.split('').map((bit, i) => {
                  const flipped = flipPositions.includes(i);
                  const isCrc = i >= result.dataBitCount;
                  return (
                    <button
                      key={i}
                      onClick={() => toggleBit(i)}
                      title={`Bit ${i + 1} (${isCrc ? 'CRC' : 'Data'})`}
                      className={`w-6 h-7 rounded border font-semibold transition cursor-pointer ${
                        flipped
                          ? 'bg-red-100 border-red-500 text-red-700'
                          : isCrc
                            ? 'bg-blue-50 border-blue-300 text-blue-800 hover:border-blue-500'
                            : 'bg-white border-slate-300 text-slate-800 hover:border-blue-400'
                      }`}
                    >
                      {bit}
                    </button>
                  );
                })}
              </div>
            </div>

            <StatusBanner
              status={result.status}
              title={
                result.isValid
                  ? 'Frame Accepted — Receiver remainder mod g(x) = 0'
                  : `Corruption Detected — Remainder ${result.receiverRemainderHex} (${result.receiverRemainderPoly})`
              }
              detail={`Generator g(x) = ${result.generatorPoly} (${result.generatorHex}). Algebraic Theorem: any burst error of length ≤ ${result.width} is indivisible by g(x) and therefore guaranteed to produce a non-zero remainder.`}
            />
          </>
        )}
      </div>

      {/* Receiver Division Trace */}
      {result && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-semibold text-slate-900">
              GF(2) Division Trace (Sender Frame Generation)
            </h4>
            <span className="text-xs text-slate-500">
              Showing {result.encodingTraceSteps.length} of {result.encodingTraceTotalSteps} XOR steps
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
            {result.encodingTraceSteps.map((s, idx) => (
              <div key={idx} className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-mono-code text-[11px] overflow-x-auto">
                <div className="text-slate-500 mb-0.5">Step {idx + 1} · pos {s.position}</div>
                <div className="text-slate-700 whitespace-nowrap">{s.before}</div>
                <div className="text-blue-700 whitespace-nowrap">⊕ {s.xorWith}</div>
                <div className="border-t border-slate-300 mt-0.5 pt-0.5 text-slate-900 font-semibold whitespace-nowrap">
                  {s.after}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
