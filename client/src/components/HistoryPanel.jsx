import { useEffect, useState } from 'react';
import { Trash2, Search, Database, RefreshCw } from 'lucide-react';
import { api } from '../api';
import { MetricTile } from './shared/StatusBanner';

const FILTERS = ['All', 'Hamming', 'Cyclic', 'CRC', 'Reed-Solomon', 'Galois Field', 'Image Channel'];

export default function HistoryPanel({ refreshToken, notify }) {
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [moduleFilter, setModuleFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [listRes, statsRes] = await Promise.all([
        api.listExperiments({ module: moduleFilter, q: query }),
        api.experimentStats(),
      ]);
      setItems(listRes.experiments || []);
      setStats(statsRes);
    } catch (e) {
      notify(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [moduleFilter, refreshToken]);

  const handleDelete = async (id) => {
    try {
      await api.deleteExperiment(id);
      setItems((prev) => prev.filter((x) => x._id !== id));
      if (selected?._id === id) setSelected(null);
      notify('Deleted experiment from MongoDB');
      api.experimentStats().then(setStats).catch(() => {});
    } catch (e) {
      notify(e.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-serif-math text-2xl font-semibold text-slate-900">
            MongoDB Experiment History
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Persistent archive of verified runs stored in <span className="font-mono-code text-blue-700">algebralab.experiments</span> with live aggregation pipelines.
          </p>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Aggregation Stats */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <MetricTile label="Saved Experiments" value={stats.totalCount} sub="Live MongoDB count" tone="blue" />
          <MetricTile label="Modules Used" value={stats.byModule.length} sub="Across 6 labs" />
          <MetricTile
            label="Errors Injected"
            value={stats.byModule.reduce((s, m) => s + (m.totalErrorsInjected || 0), 0)}
            sub="$sum aggregation"
          />
          <MetricTile
            label="Errors Corrected"
            value={stats.byModule.reduce((s, m) => s + (m.totalErrorsCorrected || 0), 0)}
            sub="$sum aggregation"
            tone="emerald"
          />
        </div>
      )}

      {/* Search & Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setModuleFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                moduleFilter === f
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
              placeholder="Search titles, structures, or summaries..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500"
            />
          </div>
          <button
            onClick={load}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
          >
            Search
          </button>
        </div>
      </div>

      {/* Results List */}
      {items.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center">
          <Database className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-700">No saved experiments yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Run any lab and click <strong>Save to MongoDB</strong> to record it here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-2.5">
            {items.map((doc) => (
              <div
                key={doc._id}
                onClick={() => setSelected(doc)}
                className={`bg-white border rounded-xl p-4 cursor-pointer transition ${
                  selected?._id === doc._id ? 'border-blue-500 ring-1 ring-blue-100' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-700 text-[10px] font-semibold uppercase">
                        {doc.module}
                      </span>
                      <span className="text-[11px] font-mono-code text-slate-500">
                        {doc.status}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 mt-1.5 truncate">{doc.title}</h4>
                    <p className="text-xs text-slate-600 mt-0.5 font-mono-code truncate">{doc.summary}</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {new Date(doc.createdAt).toLocaleString()} · {doc.algebraicStructure}
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(doc._id);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                    title="Delete record"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 h-fit">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              MongoDB Document Inspector
            </h4>
            {selected ? (
              <pre className="text-[11px] font-mono-code bg-slate-50 border border-slate-200 rounded-lg p-3 overflow-x-auto max-h-96 text-slate-800 whitespace-pre-wrap break-all">
                {JSON.stringify(selected, null, 2)}
              </pre>
            ) : (
              <p className="text-xs text-slate-500">Click an experiment card to inspect its raw MongoDB JSON document.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
