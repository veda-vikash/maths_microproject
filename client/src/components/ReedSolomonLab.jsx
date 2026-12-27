import { useEffect, useState } from 'react';
import { Save, RotateCcw, Shuffle } from 'lucide-react';
import { api } from '../api';
import { MetricTile, StatusBanner } from './shared/StatusBanner';

export default function ReedSolomonLab({ onSaved, notify }) {
  const [message, setMessage] = useState('GALOIS-256');
  const [nsym, setNsym] = useState(4);
  const [corruptions, setCorruptions] = useState([
    { index: 1, xorMask: 0x55 },
    { index: 4, xorMask: 0x2A },
  ]);
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!message.trim()) return;
    let active = true;
    const timer = setTimeout(() => {
      api
        .rsSimulate({ message, nsym, corruptions })
        .then((res) => active && setResult(res))
        .catch((e) => notify(e.message, 'error'));
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [message, nsym, corruptions]);

  const toggleByteCorruption = (idx) => {
    setCorruptions((prev) => {
      const exists = prev.find((c) => c.index === idx);
      if (exists) return prev.filter((c) => c.index !== idx);
      return [...prev, { index: idx, xorMask: ((idx * 37 + 0x53) & 0xFE) || 0x33 }];
    });
  };

  const corruptRandom = (count) => {
    if (!result) return;
    const picked = new Set();
    let seed = Date.now() % 10000;
    while (picked.size < Math.min(count, result.n)) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      picked.add(seed % result.n);
    }
    setCorruptions(
      Array.from(picked).map((idx, i) => ({
        index: idx,
        xorMask: ((i * 59 + 0x47) & 0xFE) || 0x5A,
      }))
    );
  };

  const handleSave = async () => {
    if (!result) return;
    setSaving(true);
    try {
      await api.saveExperiment({
        title: `RS(${result.n},${result.k}) · "${message.slice(0, 14)}" (${result.status})`,
        module: 'Reed-Solomon',
        algebraicStructure: 'Galois Field GF(2⁸) · BM + Chien + Forney',
        status: result.status,
        parameters: { message, nsym, corruptions },
        metrics: {
          codeRate: result.rate,
          errorsInjected: result.symbolsCorrupted,
          errorsCorrected: result.errorsCorrected,
          recoveredCorrectly: result.recoveredCorrectly,
        },
        summary: `t=${result.t}, corrupted=${result.symbolsCorrupted}, corrected=${result.errorsCorrected}, decoded="${result.decodedText}"`,
        resultSnapshot: {
          errorLocatorStr: result.errorLocatorStr,
          errorPositions: result.errorPositions,
          forneyDetails: result.forneyDetails,
          decodedText: result.decodedText,
        },
      });
      notify('Saved Reed-Solomon run to MongoDB');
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
            Reed-Solomon Codec over GF(2⁸)
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Pure-Python Berlekamp-Massey, Chien search, and Forney magnitudes over{' '}
            <span className="font-mono-code text-blue-700">F₂[x]/(x⁸+x⁴+x³+x²+1)</span>.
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
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Message Text (each byte is an element of GF(2⁸))
            </label>
            <input
              type="text"
              maxLength={32}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                setCorruptions([]);
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono-code text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Parity Symbols (2t = n − k)
            </label>
            <select
              value={nsym}
              onChange={(e) => setNsym(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
            >
              {[2, 4, 6, 8, 10, 12].map((v) => (
                <option key={v} value={v}>
                  {v} parity bytes (corrects t = {v / 2} bytes)
                </option>
              ))}
            </select>
          </div>
        </div>

        {result && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <MetricTile label="Codeword RS(n,k)" value={`(${result.n},${result.k})`} sub={`Rate ${(result.rate * 100).toFixed(1)}%`} tone="blue" />
              <MetricTile label="Capacity t" value={`${result.t} bytes`} sub={`${result.nsym} parity symbols`} />
              <MetricTile
                label="Bytes Corrupted"
                value={result.symbolsCorrupted}
                sub={result.symbolsCorrupted <= result.t ? 'Within capacity t' : 'Exceeds capacity t!'}
                tone={result.symbolsCorrupted === 0 ? 'default' : result.symbolsCorrupted <= result.t ? 'blue' : 'red'}
              />
              <MetricTile
                label="Decoded Output"
                value={result.recoveredCorrectly ? 'EXACT' : 'FAILED'}
                sub={`"${result.decodedText}"`}
                tone={result.recoveredCorrectly ? 'emerald' : 'red'}
              />
            </div>

            {/* Interactive byte strip */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Codeword Symbols (click any byte to corrupt/restore · blue = parity bytes)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => corruptRandom(result.t)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-xs font-medium cursor-pointer"
                  >
                    <Shuffle className="w-3 h-3" /> Corrupt t ({result.t})
                  </button>
                  <button
                    onClick={() => corruptRandom(result.t + 1)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-medium cursor-pointer"
                  >
                    <Shuffle className="w-3 h-3" /> Exceed t ({result.t + 1})
                  </button>
                  <button
                    onClick={() => setCorruptions([])}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 text-xs font-medium cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Clear
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2">
                {result.codeword.map((sym) => {
                  let cls = 'bg-white border-slate-200 hover:border-blue-400';
                  if (sym.corrupted && sym.wasFixed) {
                    cls = 'bg-emerald-50 border-emerald-400 ring-1 ring-emerald-200';
                  } else if (sym.corrupted) {
                    cls = 'bg-red-50 border-red-400 ring-1 ring-red-200';
                  } else if (sym.role === 'parity') {
                    cls = 'bg-blue-50/70 border-blue-200 hover:border-blue-500';
                  }
                  return (
                    <button
                      key={sym.index}
                      onClick={() => toggleByteCorruption(sym.index)}
                      className={`rounded-lg border p-2 text-left transition cursor-pointer ${cls}`}
                    >
                      <div className="flex justify-between text-[10px] text-slate-400 font-mono-code">
                        <span>#{sym.index}</span>
                        <span>{sym.role === 'parity' ? 'P' : sym.originalChar}</span>
                      </div>
                      <div className="font-mono-code text-xs font-semibold text-slate-900 mt-0.5">
                        {sym.receivedHex}
                      </div>
                      {sym.corrupted && (
                        <div className="font-mono-code text-[10px] mt-0.5">
                          {sym.wasFixed ? (
                            <span className="text-emerald-700 font-semibold">→ {sym.correctedHex}</span>
                          ) : (
                            <span className="text-red-600">was {sym.originalHex}</span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <StatusBanner
              status={result.status}
              title={
                result.status === 'VALID'
                  ? `Clean Codeword — All ${result.nsym} syndromes Sᵢ = r(αⁱ) = 0`
                  : result.status === 'CORRECTED'
                    ? `Algebraically Repaired ${result.errorsCorrected} Byte(s) — Recovered "${result.decodedText}"`
                    : `Uncorrectable — ${result.reason || 'Error count exceeds t'}`
              }
              detail={`Generator polynomial g(x) = ${result.generatorPolyStr}`}
            />
          </>
        )}
      </div>

      {/* Algebraic Decoding Pipeline Breakdown */}
      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              Step 1 · Syndromes Sᵢ = r(αⁱ)
            </h4>
            <div className="grid grid-cols-2 gap-1.5 font-mono-code text-xs">
              {result.syndromes.map((s) => (
                <div
                  key={s.index}
                  className={`flex justify-between px-2.5 py-1.5 rounded border ${
                    s.value === 0
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                      : 'bg-red-50/70 border-red-200 text-red-800'
                  }`}
                >
                  <span>S{s.index}</span>
                  <span className="font-semibold">{s.hex}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              Step 2 · Berlekamp-Massey &amp; Chien Search
            </h4>
            <div className="space-y-3 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500 mb-1">Error Locator Λ(x):</div>
                <div className="font-mono-code font-semibold text-blue-800 break-all">
                  {result.errorLocatorStr}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500 mb-1">Roots Found (Byte Indices):</div>
                <div className="font-mono-code font-semibold text-slate-900">
                  {result.errorPositions.length > 0 ? result.errorPositions.join(', ') : 'None'}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              Step 3 · Forney Error Magnitudes
            </h4>
            {result.forneyDetails.length === 0 ? (
              <div className="text-xs text-slate-500 p-3 bg-slate-50 rounded-lg border border-slate-200">
                No magnitudes to evaluate.
              </div>
            ) : (
              <div className="space-y-1.5 font-mono-code text-xs max-h-48 overflow-y-auto">
                {result.forneyDetails.map((d) => (
                  <div key={d.index} className="p-2 rounded bg-emerald-50/60 border border-emerald-200">
                    <div className="flex justify-between font-semibold text-emerald-900">
                      <span>pos #{d.index}</span>
                      <span>Y = {d.magnitudeHex}</span>
                    </div>
                    <div className="text-[10px] text-slate-600 mt-0.5">
                      Xᵢ={d.locatorXi} · Ω={d.omegaVal} · Λ′={d.derivativeVal}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
