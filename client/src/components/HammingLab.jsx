import { useEffect, useState } from 'react';
import { RotateCcw, Save, CheckCircle2 } from 'lucide-react';
import { api } from '../api';
import { BitStrip } from './shared/BitStrip';
import { MatrixCard } from './shared/MatrixCard';
import { MetricTile, StatusBanner } from './shared/StatusBanner';

export default function HammingLab({ onSaved, notify }) {
  const [extended, setExtended] = useState(false);
  const [messageBits, setMessageBits] = useState('1011');
  const [errorPositions, setErrorPositions] = useState([2]);
  const [structure, setStructure] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [subTab, setSubTab] = useState('matrices');

  useEffect(() => {
    api.hammingStructure(extended).then(setStructure).catch((e) => notify(e.message, 'error'));
  }, [extended]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .hammingSimulate({ messageBits, errorPositions, extended })
      .then((res) => active && setResult(res))
      .catch((e) => notify(e.message, 'error'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [messageBits, errorPositions, extended]);

  const toggleMessageBit = (idx) => {
    const arr = messageBits.split('');
    arr[idx] = arr[idx] === '1' ? '0' : '1';
    setMessageBits(arr.join(''));
  };

  const toggleErrorBit = (idx) => {
    setErrorPositions((prev) =>
      prev.includes(idx) ? prev.filter((p) => p !== idx) : [...prev, idx].sort((a, b) => a - b)
    );
  };

  const handleSave = async () => {
    if (!result) return;
    setSaving(true);
    try {
      await api.saveExperiment({
        title: `${result.scheme} · msg ${result.message} (${result.status})`,
        module: 'Hamming',
        algebraicStructure: `Vector Subspace C ⊂ F₂^${result.n}`,
        status: result.status,
        parameters: { extended, messageBits, errorPositions },
        metrics: {
          codeRate: Number((result.k / result.n).toFixed(4)),
          errorsInjected: result.errorsInjected,
          errorsCorrected: result.status === 'CORRECTED' ? 1 : 0,
          recoveredCorrectly: result.recoveredCorrectly,
        },
        summary: `Syndrome s=${result.syndrome}, received=${result.received}, decoded=${result.decodedMessage}`,
        resultSnapshot: {
          codeword: result.codeword,
          received: result.received,
          syndrome: result.syndrome,
          corrected: result.corrected,
          decodedMessage: result.decodedMessage,
        },
      });
      notify('Saved Hamming experiment to MongoDB');
      onSaved?.();
    } catch (e) {
      notify(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & controls */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-serif-math text-2xl font-semibold text-slate-900">
            Hamming Linear Block Codes
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Subspace <span className="font-mono-code text-blue-700">C = row(G) = null(H) ⊂ F₂ⁿ</span> with
            syndrome decoding <span className="font-mono-code text-blue-700">s = H·rᵀ mod 2</span>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              onClick={() => {
                setExtended(false);
                setErrorPositions((p) => p.filter((x) => x < 7));
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                !extended ? 'bg-white text-blue-700 shadow-sm border border-slate-200' : 'text-slate-600'
              }`}
            >
              Hamming (7,4)
            </button>
            <button
              onClick={() => setExtended(true)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                extended ? 'bg-white text-blue-700 shadow-sm border border-slate-200' : 'text-slate-600'
              }`}
            >
              Extended (8,4)
            </button>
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
      </div>

      {/* Interactive Encode -> Noise -> Decode Pipeline */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Step 1: Message */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                1. Message m ∈ F₂⁴
              </span>
              <span className="text-[11px] text-slate-400">Click bits to toggle</span>
            </div>
            <BitStrip
              bits={messageBits}
              labels={['d₁', 'd₂', 'd₃', 'd₄']}
              onToggle={toggleMessageBit}
              size="lg"
            />
          </div>

          {/* Step 2: Encoded Codeword */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                2. Codeword c = m·G
              </span>
              <span className="text-[11px] text-blue-600 font-medium">Blue = parity bits</span>
            </div>
            {result && (
              <BitStrip
                bits={result.codeword}
                labels={result.bitLabels}
                dataLength={4}
                size="md"
              />
            )}
          </div>

          {/* Step 3: Inject errors */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                3. Received r = c ⊕ e
              </span>
              <button
                onClick={() => setErrorPositions([])}
                className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Clear noise
              </button>
            </div>
            {result && (
              <BitStrip
                bits={result.received}
                labels={result.bitLabels}
                errorPositions={result.errorPositions}
                correctedIndex={result.correctedIndex}
                onToggle={toggleErrorBit}
                size="md"
              />
            )}
            <p className="text-[11px] text-slate-500 mt-2">
              Click any bit above to inject or remove a channel bit flip.
            </p>
          </div>
        </div>

        {/* Result Banner */}
        {result && (
          <StatusBanner
            status={result.status}
            title={`${result.status.replace('_', ' ')} — Decoded message: ${result.decodedMessage} ${
              result.recoveredCorrectly ? '(Exact Recovery)' : '(Differs from original)'
            }`}
            detail={result.statusDetail}
          />
        )}

        {/* Metrics Strip */}
        {result && structure && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <MetricTile label="Syndrome s = Hrᵀ" value={result.syndrome} sub="Zero iff r ∈ C" tone={result.syndrome === '0'.repeat(result.n - 4) ? 'emerald' : 'red'} />
            <MetricTile label="Errors Injected" value={result.errorsInjected} sub={`d_min = ${structure.dMin}`} tone={result.errorsInjected === 0 ? 'default' : result.errorsInjected <= 1 ? 'blue' : 'amber'} />
            <MetricTile label="Code Rate k/n" value={`${result.k}/${result.n}`} sub={`${((result.k / result.n) * 100).toFixed(1)}% payload`} />
            <MetricTile
              label="G·Hᵀ = 0 (mod 2)"
              value={structure.gHtIsZero ? 'Verified' : 'Fail'}
              sub={structure.isLinearSubspace ? 'Linear subspace ✓' : ''}
              tone="emerald"
            />
          </div>
        )}
      </div>

      {/* Sub-navigation for algebraic details */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'matrices', label: 'G & H Matrices + Equations' },
          { id: 'cosets', label: 'Standard Array / Coset Leaders' },
          { id: 'codewords', label: 'All 16 Codewords & Weights' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              subTab === tab.id
                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {subTab === 'matrices' && structure && result && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <MatrixCard
            title={`Generator Matrix G (${structure.k} × ${structure.n})`}
            subtitle="Standard form G = [I₄ | P] over GF(2)"
            matrix={structure.G}
            rowLabels={['d₁', 'd₂', 'd₃', 'd₄']}
            colLabels={structure.bitLabels}
          />
          <MatrixCard
            title={`Parity-Check Matrix H (${structure.n - structure.k} × ${structure.n})`}
            subtitle="Highlighted column matches the computed syndrome s"
            matrix={structure.H}
            rowLabels={structure.H.map((_, i) => `s${i + 1}`)}
            colLabels={structure.bitLabels}
            highlightCol={result.correctedIndex}
          />

          {/* Step-by-step encoding equations */}
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h4 className="text-sm font-semibold text-slate-900 mb-3">
              Encoding Computation (c = m·G mod 2)
            </h4>
            <div className="space-y-1.5 font-mono-code text-xs">
              {result.encodingEquations.map((eq) => (
                <div key={eq.index} className="flex items-center justify-between py-1 px-2.5 rounded bg-slate-50">
                  <span className="text-slate-700">
                    <strong>{eq.bit}</strong> = {eq.expression}
                  </span>
                  <span className="font-bold text-blue-700">= {eq.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Step-by-step syndrome equations */}
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h4 className="text-sm font-semibold text-slate-900 mb-3">
              Syndrome Computation (s = H·rᵀ mod 2)
            </h4>
            <div className="space-y-1.5 font-mono-code text-xs">
              {result.syndromeEquations.map((eq) => (
                <div key={eq.row} className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded bg-slate-50">
                  <span className="text-slate-700 truncate">
                    <strong>{eq.row}</strong> = {eq.expression}
                  </span>
                  <span className={`font-bold shrink-0 ${eq.value === 1 ? 'text-red-600' : 'text-emerald-700'}`}>
                    = {eq.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'cosets' && structure && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
            <h4 className="text-sm font-semibold text-slate-900">
              Standard Array — Cosets of C in F₂⁷ (Lagrange Index [F₂⁷ : C] = 2³ = 8)
            </h4>
          </div>
          {structure.extended ? (
            <div className="p-6 text-sm text-slate-600">
              Switch to <strong>Hamming (7,4)</strong> to view the compact 8-coset standard array. Extended (8,4)
              has 2⁴ = 16 cosets and detects all even-weight double-bit errors via the overall parity check bit p₀.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                    <th className="py-2.5 px-4 font-medium">Coset</th>
                    <th className="py-2.5 px-4 font-medium">Syndrome s</th>
                    <th className="py-2.5 px-4 font-medium">Coset Leader e</th>
                    <th className="py-2.5 px-4 font-medium">Action</th>
                    <th className="py-2.5 px-4 font-medium">Sample Coset Elements (e + C)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono-code">
                  {structure.cosetTable.map((c) => {
                    const active = result?.syndrome === c.syndrome;
                    return (
                      <tr key={c.cosetIndex} className={active ? 'bg-blue-50' : ''}>
                        <td className="py-2.5 px-4 text-slate-500">C{c.cosetIndex}</td>
                        <td className={`py-2.5 px-4 font-semibold ${active ? 'text-blue-700' : 'text-slate-900'}`}>
                          {c.syndrome}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{c.cosetLeader}</td>
                        <td className="py-2.5 px-4 font-sans text-slate-600">
                          {c.errorPosition === null ? 'No error' : `Flip bit #${c.errorPosition}`}
                        </td>
                        <td className="py-2.5 px-4 text-slate-500">{c.sampleMembers.join(', ')} …</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'codewords' && structure && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h4 className="text-sm font-semibold text-slate-900">
              Complete Codebook (|C| = 16 codewords)
            </h4>
            <div className="flex items-center gap-2 text-xs text-emerald-700 font-medium">
              <CheckCircle2 className="w-4 h-4" />
              Closed under vector addition over GF(2)
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono-code text-xs">
            {structure.codewords.map((w) => {
              const isSelected = w.message === messageBits;
              return (
                <button
                  key={w.message}
                  onClick={() => setMessageBits(w.message)}
                  className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50 border-blue-400 text-blue-900'
                      : 'bg-slate-50/70 border-slate-200 hover:border-slate-300 text-slate-800'
                  }`}
                >
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>m={w.message}</span>
                    <span>wt={w.weight}</span>
                  </div>
                  <div className="font-semibold mt-0.5 tracking-wider">{w.codeword}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
