import mongoose from 'mongoose';
import { PAYMENT_STATUS } from '../config/constants.js';

const enrollmentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
    },
    paymentId: { type: String, default: null }, // Payment gateway transaction ID
    amountPaid: { type: Number, default: 0 },
    currency: { type: String, default: 'USD' },
    enrolledAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null }, // Optional expiry for enrollment
    isActive: { type: Boolean, default: true },
    completionPercentage: { type: Number, default: 0 },
    certificateIssued: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Compound index to prevent duplicate enrollments
enrollmentSchema.index({ userId: 1, courseId: 1 }, { unique: true });

const Enrollment = mongoose.model('Enrollment', enrollmentSchema);
export default Enrollment;
