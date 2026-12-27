import express from 'express';
import mongoose from 'mongoose';
import Experiment from '../models/Experiment.js';

const router = express.Router();

function requireDb(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      error: 'MongoDB is not connected',
      detail: 'Start MongoDB Server on mongodb://127.0.0.1:27017 to save and query experiments.',
    });
  }
  next();
}

router.use(requireDb);

// GET /api/experiments — list with optional module filter and search
router.get('/', async (req, res) => {
  try {
    const { module: mod, q, limit = 50 } = req.query;
    const filter = {};
    if (mod && mod !== 'All') {
      filter.module = mod;
    }
    if (q && String(q).trim()) {
      const escaped = String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { title: { $regex: escaped, $options: 'i' } },
        { summary: { $regex: escaped, $options: 'i' } },
        { notes: { $regex: escaped, $options: 'i' } },
        { algebraicStructure: { $regex: escaped, $options: 'i' } },
      ];
    }
    const items = await Experiment.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(200, Number(limit) || 50))
      .lean();
    res.json({ experiments: items, total: items.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/experiments/stats — real MongoDB aggregation pipeline
router.get('/stats', async (req, res) => {
  try {
    const byModule = await Experiment.aggregate([
      {
        $group: {
          _id: '$module',
          count: { $sum: 1 },
          totalErrorsInjected: { $sum: { $ifNull: ['$metrics.errorsInjected', 0] } },
          totalErrorsCorrected: { $sum: { $ifNull: ['$metrics.errorsCorrected', 0] } },
          avgCodeRate: { $avg: '$metrics.codeRate' },
        },
      },
      { $sort: { count: -1 } },
    ]);
    const totalCount = await Experiment.countDocuments();
    const recent = await Experiment.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select('title module status algebraicStructure metrics createdAt')
      .lean();

    res.json({
      totalCount,
      byModule,
      recent,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/experiments/:id
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid experiment ID' });
    }
    const doc = await Experiment.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ error: 'Experiment not found' });
    res.json({ experiment: doc });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/experiments — save a computed run to MongoDB
router.post('/', async (req, res) => {
  try {
    const doc = await Experiment.create(req.body);
    res.status(201).json({ experiment: doc });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PATCH /api/experiments/:id — update notes/title
router.patch('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid experiment ID' });
    }
    const updates = {};
    if (typeof req.body.title === 'string') updates.title = req.body.title.trim();
    if (typeof req.body.notes === 'string') updates.notes = req.body.notes.trim();
    const doc = await Experiment.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true }).lean();
    if (!doc) return res.status(404).json({ error: 'Experiment not found' });
    res.json({ experiment: doc });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/experiments/:id
router.delete('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid experiment ID' });
    }
    const deleted = await Experiment.findByIdAndDelete(req.params.id).lean();
    if (!deleted) return res.status(404).json({ error: 'Experiment not found' });
    res.json({ deletedId: req.params.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
