import mongoose from 'mongoose';

const experimentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    module: {
      type: String,
      required: true,
      enum: ['Hamming', 'Cyclic', 'CRC', 'Reed-Solomon', 'Galois Field', 'Image Channel'],
    },
    algebraicStructure: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      required: true,
      trim: true,
    },
    parameters: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    metrics: {
      codeRate: { type: Number, default: null },
      errorsInjected: { type: Number, default: 0 },
      errorsCorrected: { type: Number, default: 0 },
      recoveredCorrectly: { type: Boolean, default: null },
      postBer: { type: Number, default: null },
      psnrDb: { type: Number, default: null },
    },
    summary: {
      type: String,
      default: '',
      maxlength: 400,
    },
    notes: {
      type: String,
      default: '',
      maxlength: 600,
    },
    resultSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

experimentSchema.index({ module: 1, createdAt: -1 });
experimentSchema.index({ title: 'text', summary: 'text', notes: 'text' });

export default mongoose.model('Experiment', experimentSchema);
