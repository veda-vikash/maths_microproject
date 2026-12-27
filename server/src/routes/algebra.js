import express from 'express';

const router = express.Router();

const getPythonBase = () => process.env.PYTHON_API_URL || 'http://127.0.0.1:8000';

async function proxyToPython(req, res, path, method = 'GET') {
  try {
    const url = `${getPythonBase()}${path}`;
    const options = {
      method,
      headers: { 'Content-Type': 'application/json' },
    };
    if (method !== 'GET' && method !== 'HEAD') {
      options.body = JSON.stringify(req.body ?? {});
    }
    const upstream = await fetch(url, options);
    const data = await upstream.json().catch(() => ({}));
    return res.status(upstream.status).json(data);
  } catch (err) {
    return res.status(502).json({
      error: 'Python Algebraic API is unreachable',
      detail: err.message,
      target: getPythonBase(),
    });
  }
}

router.get('/hamming/structure', (req, res) => {
  const extended = req.query.extended === 'true' ? 'true' : 'false';
  return proxyToPython(req, res, `/api/hamming/structure?extended=${extended}`, 'GET');
});

router.post('/hamming/simulate', (req, res) =>
  proxyToPython(req, res, '/api/hamming/simulate', 'POST')
);

router.get('/cyclic/presets', (req, res) =>
  proxyToPython(req, res, '/api/cyclic/presets', 'GET')
);

router.post('/cyclic/simulate', (req, res) =>
  proxyToPython(req, res, '/api/cyclic/simulate', 'POST')
);

router.get('/crc/standards', (req, res) =>
  proxyToPython(req, res, '/api/crc/standards', 'GET')
);

router.post('/crc/compute', (req, res) =>
  proxyToPython(req, res, '/api/crc/compute', 'POST')
);

router.post('/reed-solomon/simulate', (req, res) =>
  proxyToPython(req, res, '/api/reed-solomon/simulate', 'POST')
);

router.get('/gf/explore', (req, res) => {
  const m = Number(req.query.m || 3);
  return proxyToPython(req, res, `/api/gf/explore?m=${m}`, 'GET');
});

router.post('/gf/calculate', (req, res) =>
  proxyToPython(req, res, '/api/gf/calculate', 'POST')
);

router.post('/image-channel/simulate', (req, res) =>
  proxyToPython(req, res, '/api/image-channel/simulate', 'POST')
);

export default router;
