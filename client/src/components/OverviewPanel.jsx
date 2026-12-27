import {
  Binary,
  Orbit,
  ShieldCheck,
  Sigma,
  Grid3x3,
  Image as ImageIcon,
  ArrowRight,
  Database,
  Server,
  Cpu,
} from 'lucide-react';

const MODULES = [
  {
    id: 'hamming',
    title: 'Hamming (7,4) & (8,4)',
    structure: 'Vector Subspace C ⊂ F₂ⁿ',
    desc: 'Generator matrix G, parity-check matrix H, syndrome decoding s = Hrᵀ, and coset leaders.',
    icon: Binary,
    accent: 'text-blue-700 bg-blue-50 border-blue-200',
  },
  {
    id: 'cyclic',
    title: 'Cyclic & BCH Codes',
    structure: 'Quotient Ring F₂[x] / (xⁿ − 1)',
    desc: 'Principal ideals ⟨g(x)⟩, polynomial long division traces, and cyclic shift closure verification.',
    icon: Orbit,
    accent: 'text-indigo-700 bg-indigo-50 border-indigo-200',
  },
  {
    id: 'crc',
    title: 'CRC Integrity Lab',
    structure: 'Polynomial Remainder in F₂[x]',
    desc: 'Real CRC-4, CRC-8, CRC-16-CCITT & CRC-32 checksums with burst-error theorem checks.',
    icon: ShieldCheck,
    accent: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
  {
    id: 'reed-solomon',
    title: 'Reed-Solomon Codec',
    structure: 'Finite Field GF(2⁸)',
    desc: 'Berlekamp-Massey error locator, Chien search, and Forney magnitudes written from scratch.',
    icon: Sigma,
    accent: 'text-violet-700 bg-violet-50 border-violet-200',
  },
  {
    id: 'gf',
    title: 'Galois Field Explorer',
    structure: 'GF(2ᵐ) Axiom Proof',
    desc: 'Interactive Cayley addition/multiplication tables and exhaustive verification of all 7 field axioms.',
    icon: Grid3x3,
    accent: 'text-sky-700 bg-sky-50 border-sky-200',
  },
  {
    id: 'image',
    title: 'Noisy Image Channel',
    structure: 'Real BSC & Burst Recovery',
    desc: 'Transmit grayscale pixel matrices through bit-flip noise comparing Raw vs Hamming vs RS.',
    icon: ImageIcon,
    accent: 'text-amber-700 bg-amber-50 border-amber-200',
  },
];

export default function OverviewPanel({ onNavigate, health, stats }) {
  return (
    <div className="space-y-8">
      {/* Crisp Academic White Hero */}
      <div className="bg-white border border-slate-200 rounded-2xl p-8 paper-grid-bg">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-xs font-medium mb-4">
          <span>Pure Algebraic Computation</span>
          <span className="text-blue-400">•</span>
          <span>Zero AI / Zero ML</span>
        </div>
        <h2 className="font-serif-math text-3xl sm:text-4xl font-semibold text-slate-900 tracking-tight max-w-3xl">
          Algebraic Structures in Error Detection &amp; Correction
        </h2>
        <p className="text-slate-600 mt-3 max-w-2xl text-sm sm:text-base leading-relaxed">
          An interactive mathematical workbench built on <strong>React</strong>, <strong>Node.js</strong>, a{' '}
          <strong>Python FastAPI</strong> pure-algebra compute engine, and <strong>MongoDB</strong> experiment
          persistence. Every matrix multiplication, polynomial division, Galois field inverse, and Reed-Solomon
          decoding step is computed deterministically from first principles.
        </p>

        <div className="flex flex-wrap gap-3 mt-6">
          <button
            onClick={() => onNavigate('hamming')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition cursor-pointer"
          >
            Open Hamming (7,4) Lab
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => onNavigate('image')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-medium transition cursor-pointer"
          >
            Try Noisy Image Channel
          </button>
        </div>
      </div>

      {/* Live 3-Tier Architecture Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center">
            <Cpu className="w-5 h-5 text-slate-700" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-slate-500 font-medium">Python Compute Engine</div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  health?.pythonApi?.reachable ? 'bg-emerald-500' : 'bg-red-500'
                }`}
              />
              <span className="text-sm font-semibold text-slate-900">
                {health?.pythonApi?.reachable ? 'FastAPI Online (Port 8000)' : 'Offline'}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center">
            <Server className="w-5 h-5 text-slate-700" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-slate-500 font-medium">Node.js API Gateway</div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className={`w-2 h-2 rounded-full ${health?.status === 'ok' ? 'bg-emerald-500' : 'bg-red-500'}`}
              />
              <span className="text-sm font-semibold text-slate-900">
                {health?.status === 'ok' ? 'Express Online (Port 5000)' : 'Connecting...'}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center">
            <Database className="w-5 h-5 text-slate-700" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-slate-500 font-medium">MongoDB Persistence</div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  health?.mongodb?.connected ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              <span className="text-sm font-semibold text-slate-900">
                {health?.mongodb?.connected
                  ? `Connected · ${stats?.totalCount ?? 0} saved runs`
                  : 'Disconnected'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Module Directory */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-slate-900">Interactive Coding Theory Modules</h3>
          <span className="text-xs text-slate-500">Select any algebraic laboratory below</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {MODULES.map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                onClick={() => onNavigate(m.id)}
                className="group text-left bg-white border border-slate-200 hover:border-blue-400 rounded-xl p-5 transition cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className={`w-9 h-9 rounded-lg border flex items-center justify-center mb-3.5 ${m.accent}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 group-hover:text-blue-700 transition">
                    {m.title}
                  </h4>
                  <div className="font-mono-code text-[11px] text-blue-700 mt-1">{m.structure}</div>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">{m.desc}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-medium text-slate-500 group-hover:text-blue-700">
                  <span>Open workbench</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mathematical Hierarchy Reference Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <h3 className="text-sm font-semibold text-slate-900">Algebraic Structures Summary</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                <th className="py-2.5 px-5 font-medium">Coding Scheme</th>
                <th className="py-2.5 px-5 font-medium">Algebraic Structure</th>
                <th className="py-2.5 px-5 font-medium">Core Operation</th>
                <th className="py-2.5 px-5 font-medium">Guarantee</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="py-3 px-5 font-medium text-slate-900">Hamming (7,4)</td>
                <td className="py-3 px-5 font-mono-code">4D Subspace of (F₂⁷, +)</td>
                <td className="py-3 px-5 font-mono-code">c = mG, s = Hrᵀ (mod 2)</td>
                <td className="py-3 px-5">d_min = 3 (SEC)</td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-medium text-slate-900">Extended Hamming (8,4)</td>
                <td className="py-3 px-5 font-mono-code">Even-parity subspace of F₂⁸</td>
                <td className="py-3 px-5 font-mono-code">Adds p₀ = ⊕ cᵢ</td>
                <td className="py-3 px-5">d_min = 4 (SEC-DED)</td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-medium text-slate-900">Cyclic &amp; BCH Codes</td>
                <td className="py-3 px-5 font-mono-code">Ideal ⟨g(x)⟩ ◁ F₂[x]/(xⁿ−1)</td>
                <td className="py-3 px-5 font-mono-code">s(x) = r(x) mod g(x)</td>
                <td className="py-3 px-5">Cyclic shift invariant</td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-medium text-slate-900">CRC (IEEE / CCITT)</td>
                <td className="py-3 px-5 font-mono-code">Polynomial ring F₂[x]</td>
                <td className="py-3 px-5 font-mono-code">xʳM(x) mod g(x)</td>
                <td className="py-3 px-5">Detects all bursts ≤ deg(g)</td>
              </tr>
              <tr>
                <td className="py-3 px-5 font-medium text-slate-900">Reed-Solomon (n,k)</td>
                <td className="py-3 px-5 font-mono-code">Galois Field GF(2⁸)</td>
                <td className="py-3 px-5 font-mono-code">BM + Chien + Forney</td>
                <td className="py-3 px-5">Corrects up to t = (n−k)/2 bytes</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
