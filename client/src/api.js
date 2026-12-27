const JSON_HEADERS = { 'Content-Type': 'application/json' };

async function request(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { ...JSON_HEADERS, ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => request('/api/health'),

  // Hamming
  hammingStructure: (extended = false) =>
    request(`/api/algebra/hamming/structure?extended=${extended}`),
  hammingSimulate: (body) =>
    request('/api/algebra/hamming/simulate', { method: 'POST', body: JSON.stringify(body) }),

  // Cyclic
  cyclicPresets: () => request('/api/algebra/cyclic/presets'),
  cyclicSimulate: (body) =>
    request('/api/algebra/cyclic/simulate', { method: 'POST', body: JSON.stringify(body) }),

  // CRC
  crcStandards: () => request('/api/algebra/crc/standards'),
  crcCompute: (body) =>
    request('/api/algebra/crc/compute', { method: 'POST', body: JSON.stringify(body) }),

  // Reed-Solomon
  rsSimulate: (body) =>
    request('/api/algebra/reed-solomon/simulate', { method: 'POST', body: JSON.stringify(body) }),

  // Galois Field
  gfExplore: (m = 3) => request(`/api/algebra/gf/explore?m=${m}`),
  gfCalculate: (body) =>
    request('/api/algebra/gf/calculate', { method: 'POST', body: JSON.stringify(body) }),

  // Image Channel
  imageSimulate: (body) =>
    request('/api/algebra/image-channel/simulate', { method: 'POST', body: JSON.stringify(body) }),

  // MongoDB Experiments
  listExperiments: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.module) qs.set('module', params.module);
    if (params.q) qs.set('q', params.q);
    return request(`/api/experiments?${qs.toString()}`);
  },
  experimentStats: () => request('/api/experiments/stats'),
  saveExperiment: (payload) =>
    request('/api/experiments', { method: 'POST', body: JSON.stringify(payload) }),
  updateExperiment: (id, payload) =>
    request(`/api/experiments/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteExperiment: (id) =>
    request(`/api/experiments/${id}`, { method: 'DELETE' }),
};
