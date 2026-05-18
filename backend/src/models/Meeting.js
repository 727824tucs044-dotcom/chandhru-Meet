import mongoose from 'mongoose';
import { MEETING_STATUS } from '../config/constants.js';
import { v4 as uuidv4 } from 'uuid';

const meetingSchema = new mongoose.Schema(
  {
    meetingId: {
      type: String,
      default: () => uuidv4(),
      unique: true,
    },
    title: {
      type: String,
      required: [true, 'Meeting title is required'],
      maxlength: [200, 'Title too long'],
    },
    hostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(MEETING_STATUS),
      default: MEETING_STATUS.SCHEDULED,
    },
    scheduledAt: { type: Date, required: true },
    startedAt: { type: Date, default: null },
    endedAt: { type: Date, default: null },
    durationMinutes: { type: Number, default: 60 },
    participants: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        joinedAt: { type: Date },
        leftAt: { type: Date },
        deviceFingerprint: { type: String },
        ipAddress: { type: String },
        faceVerified: { type: Boolean, default: false },
      },
    ],
    maxParticipants: { type: Number, default: 50 },
    isRecorded: { type: Boolean, default: false },
    chatEnabled: { type: Boolean, default: true },
    screenShareEnabled: { type: Boolean, default: true },
    waitingRoomEnabled: { type: Boolean, default: false },
    usedJoinTokens: [{ type: String }], // Track used tokens to prevent replay
    description: { type: String, default: '' },
    agenda: { type: String, default: '' },
  },
  { timestamps: true }
);

meetingSchema.index({ courseId: 1, scheduledAt: 1 });
meetingSchema.index({ hostId: 1 });

const Meeting = mongoose.model('Meeting', meetingSchema);
export default Meeting;
