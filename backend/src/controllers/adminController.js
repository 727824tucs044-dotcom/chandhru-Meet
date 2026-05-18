import User from '../models/User.js';
import Course from '../models/Course.js';
import Meeting from '../models/Meeting.js';
import Enrollment from '../models/Enrollment.js';
import FraudLog from '../models/FraudLog.js';
import Attendance from '../models/Attendance.js';
import logger from '../utils/logger.js';

// ─── Dashboard Stats ─────────────────────────────────────────────────────────

export const getDashboardStats = async (req, res) => {
  try {
    const [
      totalUsers, totalCourses, totalMeetings,
      activeStudents, activeMeetings, unresolvedFraud,
      recentEnrollments, totalRevenue,
    ] = await Promise.all([
      User.countDocuments(),
      Course.countDocuments({ isActive: true }),
      Meeting.countDocuments(),
      User.countDocuments({ role: 'student', isVerified: true }),
      Meeting.countDocuments({ status: 'active' }),
      FraudLog.countDocuments({ isResolved: false }),
      Enrollment.find({ paymentStatus: 'completed' })
        .populate('userId', 'name email')
        .populate('courseId', 'title price')
        .sort({ createdAt: -1 })
        .limit(5),
      Enrollment.aggregate([
        { $match: { paymentStatus: 'completed' } },
        { $group: { _id: null, total: { $sum: '$amountPaid' } } },
      ]),
    ]);

    res.json({
      success: true,
      stats: {
        totalUsers, totalCourses, totalMeetings,
        activeStudents, activeMeetings, unresolvedFraud,
        totalRevenue: totalRevenue[0]?.total || 0,
      },
      recentEnrollments,
    });
  } catch (error) {
    logger.error(`getDashboardStats: ${error.message}`);
    res.status(500).json({ success: false, message: 'Failed to fetch stats.' });
  }
};

// ─── Get All Users ────────────────────────────────────────────────────────────

export const getUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20, role, search, suspicious } = req.query;
    const query = {};
    if (role) query.role = role;
    if (suspicious === 'true') query.isSuspicious = true;
    if (search) query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [users, total] = await Promise.all([
      User.find(query).sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit)),
      User.countDocuments(query),
    ]);
    res.json({ success: true, users, total });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch users.' });
  }
};

// ─── Block / Unblock User ─────────────────────────────────────────────────────

export const blockUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const { block, reason } = req.body;
    const user = await User.findByIdAndUpdate(
      userId,
      { isBlocked: block, suspiciousReason: reason || null },
      { new: true }
    );
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    logger.info(`Admin ${req.userId} ${block ? 'blocked' : 'unblocked'} user ${userId}`);
    res.json({ success: true, message: `User ${block ? 'blocked' : 'unblocked'}.`, user });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update user.' });
  }
};

// ─── Fraud Logs ───────────────────────────────────────────────────────────────

export const getFraudLogs = async (req, res) => {
  try {
    const { page = 1, limit = 20, severity, isResolved, type } = req.query;
    const query = {};
    if (severity) query.severity = severity;
    if (isResolved !== undefined) query.isResolved = isResolved === 'true';
    if (type) query.type = type;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [logs, total] = await Promise.all([
      FraudLog.find(query)
        .populate('userId', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      FraudLog.countDocuments(query),
    ]);
    res.json({ success: true, logs, total });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch fraud logs.' });
  }
};

// ─── Resolve Fraud Log ────────────────────────────────────────────────────────

export const resolveFraudLog = async (req, res) => {
  try {
    const { logId } = req.params;
    const { actionTaken } = req.body;
    const log = await FraudLog.findByIdAndUpdate(
      logId,
      { isResolved: true, resolvedBy: req.userId, resolvedAt: new Date(), actionTaken },
      { new: true }
    );
    if (!log) return res.status(404).json({ success: false, message: 'Log not found.' });
    res.json({ success: true, message: 'Fraud log resolved.', log });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to resolve log.' });
  }
};

// ─── Attendance Reports ───────────────────────────────────────────────────────

export const getAttendanceReport = async (req, res) => {
  try {
    const { courseId, meetingId } = req.query;
    const query = {};
    if (courseId) query.courseId = courseId;
    if (meetingId) query.meetingId = meetingId;

    const attendance = await Attendance.find(query)
      .populate('userId', 'name email avatar')
      .populate('courseId', 'title')
      .sort({ joinedAt: -1 });

    res.json({ success: true, attendance });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch attendance.' });
  }
};
