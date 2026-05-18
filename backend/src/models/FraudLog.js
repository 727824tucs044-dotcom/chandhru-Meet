import mongoose from 'mongoose';
import { FRAUD_SEVERITY, FRAUD_TYPES } from '../config/constants.js';

const fraudLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: Object.values(FRAUD_TYPES),
      required: true,
    },
    severity: {
      type: String,
      enum: Object.values(FRAUD_SEVERITY),
      default: FRAUD_SEVERITY.MEDIUM,
    },
    ipAddress: { type: String },
    deviceInfo: {
      fingerprint: { type: String },
      userAgent: { type: String },
      platform: { type: String },
    },
    location: {
      city: { type: String },
      country: { type: String },
      lat: { type: Number },
      lon: { type: Number },
    },
    description: { type: String, required: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    isResolved: { type: Boolean, default: false },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: { type: Date, default: null },
    actionTaken: { type: String, default: null },
    meetingId: { type: String, default: null },
  },
  { timestamps: true }
);

fraudLogSchema.index({ userId: 1, createdAt: -1 });
fraudLogSchema.index({ severity: 1, isResolved: 1 });
fraudLogSchema.index({ type: 1 });

const FraudLog = mongoose.model('FraudLog', fraudLogSchema);
export default FraudLog;
