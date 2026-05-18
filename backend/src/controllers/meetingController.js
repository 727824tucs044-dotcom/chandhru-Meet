import Meeting from '../models/Meeting.js';
import Enrollment from '../models/Enrollment.js';
import Attendance from '../models/Attendance.js';
import User from '../models/User.js';
import { signMeetingToken, verifyMeetingToken } from '../utils/jwt.js';
import { logFraud } from '../services/fraudDetection.js';
import { FRAUD_TYPES, FRAUD_SEVERITY, ROLES } from '../config/constants.js';
import logger from '../utils/logger.js';

const getClientIP = (req) =>
  req.headers['x-forwarded-for']?.split(',')[0] || req.socket.remoteAddress || '127.0.0.1';

// ─── Create Meeting ─────────────────────────────────────────────────────────

export const createMeeting = async (req, res) => {
  try {
    const { title, courseId, scheduledAt, durationMinutes, description } = req.body;

    // Check course exists + user is instructor/admin
    const meeting = await Meeting.create({
      title,
      courseId,
      hostId: req.userId,
      scheduledAt: new Date(scheduledAt),
      durationMinutes: durationMinutes || 60,
      description: description || '',
    });

    logger.info(`Meeting created: ${meeting.meetingId} by ${req.userId}`);
    res.status(201).json({ success: true, meeting });
  } catch (error) {
    logger.error(`createMeeting: ${error.message}`);
    res.status(500).json({ success: false, message: 'Failed to create meeting.' });
  }
};

// ─── Get Meetings for Course ────────────────────────────────────────────────

export const getMeetings = async (req, res) => {
  try {
    const { courseId } = req.params;
    const meetings = await Meeting.find({ courseId })
      .populate('hostId', 'name avatar')
      .sort({ scheduledAt: 1 });
    res.json({ success: true, meetings });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch meetings.' });
  }
};

// ─── Generate Secure Join Token ─────────────────────────────────────────────

export const generateJoinToken = async (req, res) => {
  try {
    const { meetingId } = req.params;
    const ipAddress = getClientIP(req);

    const meeting = await Meeting.findOne({ meetingId });
    if (!meeting) return res.status(404).json({ success: false, message: 'Meeting not found.' });

    if (meeting.status === 'ended')
      return res.status(400).json({ success: false, message: 'Meeting has ended.' });

    // Admin and instructor bypass enrollment check
    if (req.user.role === ROLES.STUDENT) {
      const enrollment = await Enrollment.findOne({
        userId: req.userId,
        courseId: meeting.courseId,
        paymentStatus: 'completed',
        isActive: true,
      });
      if (!enrollment)
        return res.status(403).json({
          success: false,
          message: 'You are not enrolled in this course.',
        });
    }

    // Issue a meeting-specific JWT
    const token = signMeetingToken({
      userId: req.userId,
      meetingId: meeting.meetingId,
      courseId: meeting.courseId.toString(),
      role: req.user.role,
      ipAddress,
    });

    logger.info(`Join token issued: meeting ${meetingId} for user ${req.userId}`);
    res.json({ success: true, token, meetingId: meeting.meetingId, meeting });
  } catch (error) {
    logger.error(`generateJoinToken: ${error.message}`);
    res.status(500).json({ success: false, message: 'Failed to generate join token.' });
  }
};

// ─── Validate Join Token ────────────────────────────────────────────────────

export const validateJoinToken = async (req, res) => {
  try {
    const { token } = req.body;
    const ipAddress = getClientIP(req);

    let decoded;
    try {
      decoded = verifyMeetingToken(token);
    } catch {
      return res.status(401).json({ success: false, message: 'Invalid or expired join token.' });
    }

    const meeting = await Meeting.findOne({ meetingId: decoded.meetingId });
    if (!meeting) return res.status(404).json({ success: false, message: 'Meeting not found.' });

    if (meeting.status === 'ended')
      return res.status(400).json({ success: false, message: 'Meeting has already ended.' });

    // Prevent token replay — check if token was already used
    if (meeting.usedJoinTokens.includes(token)) {
      await logFraud({
        userId: decoded.userId,
        type: FRAUD_TYPES.TOKEN_REUSE,
        severity: FRAUD_SEVERITY.HIGH,
        ipAddress,
        description: 'Attempted to reuse a meeting join token.',
        meetingId: meeting.meetingId,
      });
      return res.status(401).json({ success: false, message: 'Token already used. Request a new one.' });
    }

    // Detect IP mismatch
    if (decoded.ipAddress && decoded.ipAddress !== ipAddress) {
      await logFraud({
        userId: decoded.userId,
        type: FRAUD_TYPES.IP_SWITCHING,
        severity: FRAUD_SEVERITY.MEDIUM,
        ipAddress,
        description: `Join token IP mismatch: issued for ${decoded.ipAddress}, used from ${ipAddress}`,
        meetingId: meeting.meetingId,
      });
    }

    // Mark token as used
    meeting.usedJoinTokens.push(token);
    if (meeting.status === 'scheduled') meeting.status = 'active';
    if (!meeting.startedAt) meeting.startedAt = new Date();
    await meeting.save();

    const user = await User.findById(decoded.userId).select('name email avatar role hasFaceRegistered');

    res.json({
      success: true,
      meeting,
      user,
      requiresFaceVerification: user.hasFaceRegistered,
    });
  } catch (error) {
    logger.error(`validateJoinToken: ${error.message}`);
    res.status(500).json({ success: false, message: 'Server error validating token.' });
  }
};

// ─── End Meeting ────────────────────────────────────────────────────────────

export const endMeeting = async (req, res) => {
  try {
    const { meetingId } = req.params;
    const meeting = await Meeting.findOne({ meetingId });
    if (!meeting) return res.status(404).json({ success: false, message: 'Meeting not found.' });

    if (req.user.role !== ROLES.ADMIN && meeting.hostId.toString() !== req.userId)
      return res.status(403).json({ success: false, message: 'Only the host can end this meeting.' });

    meeting.status = 'ended';
    meeting.endedAt = new Date();
    await meeting.save();

    res.json({ success: true, message: 'Meeting ended.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to end meeting.' });
  }
};

// ─── Get All Active Meetings (Admin) ────────────────────────────────────────

export const getAllMeetings = async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const query = status ? { status } : {};
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [meetings, total] = await Promise.all([
      Meeting.find(query)
        .populate('hostId', 'name email')
        .populate('courseId', 'title')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Meeting.countDocuments(query),
    ]);
    res.json({ success: true, meetings, total });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch meetings.' });
  }
};
