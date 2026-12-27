import { useEffect, useState } from 'react';
import {
  LayoutGrid,
  Binary,
  Orbit,
  ShieldCheck,
  Sigma,
  Grid3x3,
  Image as ImageIcon,
  History,
  Menu,
  X,
} from 'lucide-react';
import { api } from './api';
import OverviewPanel from './components/OverviewPanel';
import HammingLab from './components/HammingLab';
import CyclicLab from './components/CyclicLab';
import CrcLab from './components/CrcLab';
import ReedSolomonLab from './components/ReedSolomonLab';
import GaloisFieldLab from './components/GaloisFieldLab';
import ImageChannelLab from './components/ImageChannelLab';
import HistoryPanel from './components/HistoryPanel';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'hamming', label: 'Hamming (7,4) / (8,4)', icon: Binary },
  { id: 'cyclic', label: 'Cyclic & BCH Codes', icon: Orbit },
  { id: 'crc', label: 'CRC Checksums', icon: ShieldCheck },
  { id: 'reed-solomon', label: 'Reed-Solomon GF(2⁸)', icon: Sigma },
  { id: 'gf', label: 'Galois Field Explorer', icon: Grid3x3 },
  { id: 'image', label: 'Noisy Image Channel', icon: ImageIcon },
  { id: 'history', label: 'MongoDB History', icon: History },
];

export default function App() {
  const [active, setActive] = useState('overview');
  const [health, setHealth] = useState(null);
  const [stats, setStats] = useState(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [toast, setToast] = useState(null);
  const [mobileMenu, setMobileMenu] = useState(false);

  const notify = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  const refreshSystem = () => {
    api.health().then(setHealth).catch(() => {});
    api.experimentStats().then(setStats).catch(() => {});
  };

  useEffect(() => {
    refreshSystem();
  }, [refreshToken]);

  const handleSaved = () => setRefreshToken((n) => n + 1);

  return (
    <div className="min-h-screen bg-white text-slate-900 flex">
      {/* Crisp White Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform lg:translate-x-0 lg:static ${
          mobileMenu ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center font-serif-math font-bold text-lg">
              𝔽
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-slate-900">AlgebraLab</div>
              <div className="text-[10px] text-slate-500 font-medium">Coding Theory · No AI</div>
            </div>
          </div>
          <button onClick={() => setMobileMenu(false)} className="lg:hidden p-1 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActive(item.id);
                  setMobileMenu(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  isActive
                    ? 'bg-blue-50 text-blue-800 border border-blue-200'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
                {item.id === 'history' && stats?.totalCount > 0 && (
                  <span className="ml-auto px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-mono-code">
                    {stats.totalCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 bg-slate-50/70 space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between text-slate-600">
            <span>Python API</span>
            <span className={`font-medium ${health?.pythonApi?.reachable ? 'text-emerald-700' : 'text-red-600'}`}>
              {health?.pythonApi?.reachable ? '● Online' : '● Offline'}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-600">
            <span>Node.js Server</span>
            <span className={`font-medium ${health?.status === 'ok' ? 'text-emerald-700' : 'text-red-600'}`}>
              {health?.status === 'ok' ? '● Online' : '● Offline'}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-600">
            <span>MongoDB</span>
            <span className={`font-medium ${health?.mongodb?.connected ? 'text-emerald-700' : 'text-amber-600'}`}>
              {health?.mongodb?.connected ? '● Connected' : '● Offline'}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content Canvas */}
      <div className="flex-1 min-w-0 flex flex-col bg-white">
        <header className="h-16 px-4 sm:px-8 border-b border-slate-200 bg-white flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenu(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs text-slate-500">
              <span className="font-medium text-slate-900">
                {NAV_ITEMS.find((n) => n.id === active)?.label}
              </span>
              <span className="hidden sm:inline"> · Deterministic Algebraic Structures Workbench</span>
            </div>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-medium">
            <span className="px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-slate-700">
              React · Node · FastAPI · MongoDB
            </span>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-7 bg-white">
          {active === 'overview' && (
            <OverviewPanel onNavigate={setActive} health={health} stats={stats} />
          )}
          {active === 'hamming' && <HammingLab onSaved={handleSaved} notify={notify} />}
          {active === 'cyclic' && <CyclicLab onSaved={handleSaved} notify={notify} />}
          {active === 'crc' && <CrcLab onSaved={handleSaved} notify={notify} />}
          {active === 'reed-solomon' && <ReedSolomonLab onSaved={handleSaved} notify={notify} />}
          {active === 'gf' && <GaloisFieldLab onSaved={handleSaved} notify={notify} />}
          {active === 'image' && <ImageChannelLab onSaved={handleSaved} notify={notify} />}
          {active === 'history' && <HistoryPanel refreshToken={refreshToken} notify={notify} />}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl border text-xs font-medium shadow-sm ${
            toast.type === 'error'
              ? 'bg-red-50 border-red-300 text-red-800'
              : 'bg-emerald-50 border-emerald-300 text-emerald-800'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
