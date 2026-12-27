import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

import algebraRoutes from './routes/algebra.js';
import experimentRoutes from './routes/experiments.js';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 5000);
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/algebralab';
const PYTHON_API_URL = process.env.PYTHON_API_URL || 'http://127.0.0.1:8000';

app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', async (req, res) => {
  const mongoState = mongoose.connection.readyState;
  const mongoLabels = ['disconnected', 'connected', 'connecting', 'disconnecting'];

  let pythonStatus = { reachable: false };
  try {
    const r = await fetch(`${PYTHON_API_URL}/health`);
    if (r.ok) {
      const json = await r.json();
      pythonStatus = { reachable: true, ...json };
    }
  } catch (err) {
    pythonStatus = { reachable: false, error: err.message };
  }

  res.json({
    status: 'ok',
    service: 'algebralab-node-server',
    aiUsed: false,
    mongodb: {
      state: mongoLabels[mongoState] || 'unknown',
      connected: mongoState === 1,
      uri: MONGODB_URI.replace(/\/\/.*@/, '//***@'),
    },
    pythonApi: pythonStatus,
  });
});

app.use('/api/algebra', algebraRoutes);
app.use('/api/experiments', experimentRoutes);

async function start() {
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    console.log(`[MongoDB] Connected to ${MONGODB_URI}`);
  } catch (err) {
    console.error(`[MongoDB] Connection failed: ${err.message}`);
  }

  app.listen(PORT, () => {
    console.log(`[Node API] Listening on http://localhost:${PORT}`);
    console.log(`[Node API] Proxying algebra compute to ${PYTHON_API_URL}`);
  });
}

start();
