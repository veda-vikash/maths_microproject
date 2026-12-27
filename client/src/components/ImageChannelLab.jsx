import { useEffect, useRef, useState } from 'react';
import { Play, Save, Upload } from 'lucide-react';
import { api } from '../api';
import { MetricTile } from './shared/StatusBanner';

export default function ImageChannelLab({ onSaved, notify }) {
  const [pattern, setPattern] = useState('emblem');
  const [imageBase64, setImageBase64] = useState(null);
  const [noiseMode, setNoiseMode] = useState('bsc');
  const [ber, setBer] = useState(0.015);
  const [rsNsym, setRsNsym] = useState(6);
  const [seed, setSeed] = useState(42);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  const runSim = async (override = {}) => {
    setLoading(true);
    try {
      const res = await api.imageSimulate({
        pattern,
        imageBase64,
        size: 32,
        bitErrorRate: ber,
        rsNsym,
        noiseMode,
        seed,
        ...override,
      });
      setResult(res);
    } catch (e) {
      notify(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSim();
  }, []);

  const handleUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImageBase64(reader.result);
      runSim({ imageBase64: reader.result });
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!result) return;
    setSaving(true);
    try {
      const hm = result.metrics.hamming;
      const rs = result.metrics.reedSolomon;
      const un = result.metrics.uncoded;
      await api.saveExperiment({
        title: `Image Channel (${result.noiseMode.toUpperCase()} ${(result.bitErrorRateInput * 100).toFixed(1)}%)`,
        module: 'Image Channel',
        algebraicStructure: 'BSC / Burst · Hamming (7,4) vs RS GF(2⁸)',
        status: rs.postBer === 0 || hm.postBer < un.postBer ? 'IMPROVED' : 'NOISY',
        parameters: { pattern: result.pattern, noiseMode, ber, rsNsym, seed },
        metrics: {
          codeRate: rs.codeRate,
          errorsInjected: un.channelBitFlips,
          errorsCorrected: hm.codewordsCorrected + rs.symbolsCorrected,
          recoveredCorrectly: rs.perfectRecovery || hm.perfectRecovery,
          postBer: Math.min(hm.postBer, rs.postBer),
          psnrDb: rs.psnrDb ?? hm.psnrDb,
        },
        summary: `Post-errors: Raw=${un.postDecodeBitErrors}, Hamming=${hm.postDecodeBitErrors}, RS=${rs.postDecodeBitErrors}`,
        resultSnapshot: {
          metrics: result.metrics,
        },
      });
      notify('Saved Image Channel benchmark to MongoDB');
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
            Visual Noisy Image Channel
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Real 32×32 grayscale pixel matrices encoded &amp; decoded bit-by-bit using{' '}
            <strong>Hamming (7,4)</strong> and <strong>Reed-Solomon GF(2⁸)</strong>. Zero AI.
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving || !result}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium transition cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          Save Benchmark
        </button>
      </div>

      {/* Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Test Image Source</label>
            <select
              value={imageBase64 ? 'uploaded' : pattern}
              onChange={(e) => {
                if (e.target.value !== 'uploaded') {
                  setImageBase64(null);
                  setPattern(e.target.value);
                }
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
            >
              <option value="emblem">Geometric Emblem</option>
              <option value="checkerboard">Checkerboard Grid</option>
              <option value="gradient_rings">Concentric Rings</option>
              {imageBase64 && <option value="uploaded">Uploaded Image</option>}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Channel Noise Model</label>
            <select
              value={noiseMode}
              onChange={(e) => setNoiseMode(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
            >
              <option value="bsc">Random Bit Flips (BSC)</option>
              <option value="burst">8-bit Burst Errors</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Noise Intensity: {(ber * 100).toFixed(1)}%
            </label>
            <input
              type="range"
              min="0.005"
              max="0.06"
              step="0.005"
              value={ber}
              onChange={(e) => setBer(Number(e.target.value))}
              className="w-full accent-blue-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">RS Parity (per row)</label>
            <select
              value={rsNsym}
              onChange={(e) => setRsNsym(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
            >
              {[2, 4, 6, 8].map((v) => (
                <option key={v} value={v}>
                  {v} bytes (t = {v / 2})
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => runSim()}
              disabled={loading}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              {loading ? 'Running...' : 'Simulate'}
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              title="Upload your own image"
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
            <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} className="hidden" />
          </div>
        </div>
        <p className="text-[11px] text-slate-500">
          Tip: Try <strong>Random Bit Flips (BSC)</strong> to see Hamming (7,4) crush isolated bit noise, then switch to{' '}
          <strong>8-bit Burst Errors</strong> to watch Reed-Solomon GF(2⁸) achieve near-lossless burst recovery!
        </p>
      </div>

      {/* 4-Panel Image Comparison */}
      {result && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                title: 'Original Source',
                img: result.images.original,
                badge: '32×32 · 8-bit',
                tone: 'text-slate-600 bg-slate-100',
                meta: `${result.originalBytes} bytes`,
              },
              {
                title: 'Uncoded Raw',
                img: result.images.uncoded,
                badge: `${result.metrics.uncoded.postDecodeBitErrors} bit errs`,
                tone: 'text-red-700 bg-red-50',
                meta: `PSNR: ${result.metrics.uncoded.psnrDb ?? '∞'} dB`,
              },
              {
                title: 'Hamming (7,4)',
                img: result.images.hamming,
                badge: `${result.metrics.hamming.postDecodeBitErrors} bit errs`,
                tone: result.metrics.hamming.postDecodeBitErrors === 0 ? 'text-emerald-700 bg-emerald-50' : 'text-blue-700 bg-blue-50',
                meta: `PSNR: ${result.metrics.hamming.psnrDb ?? '∞'} dB · ${result.metrics.hamming.codewordsCorrected} fixed`,
              },
              {
                title: result.metrics.reedSolomon.name,
                img: result.images.reedSolomon,
                badge: `${result.metrics.reedSolomon.postDecodeBitErrors} bit errs`,
                tone: result.metrics.reedSolomon.postDecodeBitErrors === 0 ? 'text-emerald-700 bg-emerald-50' : 'text-violet-700 bg-violet-50',
                meta: `PSNR: ${result.metrics.reedSolomon.psnrDb ?? '∞'} dB · ${result.metrics.reedSolomon.symbolsCorrected}B fixed`,
              },
            ].map((card) => (
              <div key={card.title} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col items-center">
                <div className="w-full flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-slate-900">{card.title}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono-code font-semibold ${card.tone}`}>
                    {card.badge}
                  </span>
                </div>
                <img
                  src={card.img}
                  alt={card.title}
                  className="w-full aspect-square object-contain rounded-lg border border-slate-200 bg-slate-50"
                  style={{ imageRendering: 'pixelated' }}
                />
                <div className="w-full text-[11px] font-mono-code text-slate-500 mt-2.5 text-center">
                  {card.meta}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <MetricTile
              label="Uncoded BER"
              value={`${(result.metrics.uncoded.postBer * 100).toFixed(3)}%`}
              sub={`${result.metrics.uncoded.latencyMs} ms · Rate 1.00`}
              tone="red"
            />
            <MetricTile
              label="Hamming (7,4) BER"
              value={`${(result.metrics.hamming.postBer * 100).toFixed(3)}%`}
              sub={`${result.metrics.hamming.latencyMs} ms · Rate ${result.metrics.hamming.codeRate}`}
              tone="blue"
            />
            <MetricTile
              label="Reed-Solomon BER"
              value={`${(result.metrics.reedSolomon.postBer * 100).toFixed(3)}%`}
              sub={`${result.metrics.reedSolomon.latencyMs} ms · ${result.metrics.reedSolomon.blocksPerfect}/${result.metrics.reedSolomon.blocksTotal} rows exact`}
              tone={result.metrics.reedSolomon.postBer === 0 ? 'emerald' : 'blue'}
            />
          </div>
        </>
      )}
    </div>
  );
}
