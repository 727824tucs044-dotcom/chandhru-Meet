import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    meetingId: {
      type: String,
      required: true,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    joinedAt: { type: Date, required: true },
    leftAt: { type: Date, default: null },
    durationMinutes: { type: Number, default: 0 },
    faceVerified: { type: Boolean, default: false },
    faceVerificationScore: { type: Number, default: 0 },
    deviceFingerprint: { type: String },
    ipAddress: { type: String },
    status: {
      type: String,
      enum: ['present', 'absent', 'partial', 'unverified'],
      default: 'present',
    },
    participationScore: { type: Number, default: 0 }, // Based on activity
    chatMessages: { type: Number, default: 0 },
    isFlagged: { type: Boolean, default: false },
    flagReason: { type: String, default: null },
  },
  { timestamps: true }
);

attendanceSchema.index({ userId: 1, meetingId: 1 }, { unique: true });
attendanceSchema.index({ courseId: 1, userId: 1 });

const Attendance = mongoose.model('Attendance', attendanceSchema);
export default Attendance;
