import Enrollment from '../models/Enrollment.js';
import Course from '../models/Course.js';
import logger from '../utils/logger.js';

export const enrollCourse = async (req, res) => {
  try {
    const { courseId, paymentId, amountPaid } = req.body;
    const course = await Course.findById(courseId);
    if (!course || !course.isActive)
      return res.status(404).json({ success: false, message: 'Course not found.' });

    if (course.currentEnrollments >= course.maxEnrollments)
      return res.status(400).json({ success: false, message: 'Course is full.' });

    const existing = await Enrollment.findOne({ userId: req.userId, courseId });
    if (existing?.paymentStatus === 'completed')
      return res.status(409).json({ success: false, message: 'Already enrolled.' });

    if (existing) {
      existing.paymentStatus = 'completed';
      existing.paymentId = paymentId;
      existing.amountPaid = amountPaid || course.price;
      await existing.save();
      await Course.findByIdAndUpdate(courseId, { $inc: { currentEnrollments: 1 } });
      return res.json({ success: true, enrollment: existing });
    }

    const enrollment = await Enrollment.create({
      userId: req.userId,
      courseId,
      paymentStatus: 'completed',
      paymentId: paymentId || `manual_${Date.now()}`,
      amountPaid: amountPaid || course.price,
    });
    await Course.findByIdAndUpdate(courseId, { $inc: { currentEnrollments: 1 } });
    res.status(201).json({ success: true, enrollment });
  } catch (error) {
    if (error.code === 11000)
      return res.status(409).json({ success: false, message: 'Already enrolled.' });
    logger.error(`enrollCourse: ${error.message}`);
    res.status(500).json({ success: false, message: 'Enrollment failed.' });
  }
};

export const getMyEnrollments = async (req, res) => {
  try {
    const enrollments = await Enrollment.find({
      userId: req.userId,
      paymentStatus: 'completed',
      isActive: true,
    }).populate({
      path: 'courseId',
      select: 'title description thumbnail category level price instructorId',
      populate: { path: 'instructorId', select: 'name avatar' },
    });
    res.json({ success: true, enrollments });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch enrollments.' });
  }
};

export const checkEnrollment = async (req, res) => {
  try {
    const { courseId } = req.params;
    const enrollment = await Enrollment.findOne({
      userId: req.userId,
      courseId,
      paymentStatus: 'completed',
      isActive: true,
    });
    res.json({ success: true, isEnrolled: !!enrollment, enrollment });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to check enrollment.' });
  }
};

export const getAllEnrollments = async (req, res) => {
  try {
    const { page = 1, limit = 20, courseId } = req.query;
    const query = courseId ? { courseId } : {};
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [enrollments, total] = await Promise.all([
      Enrollment.find(query)
        .populate('userId', 'name email')
        .populate('courseId', 'title price')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Enrollment.countDocuments(query),
    ]);
    res.json({ success: true, enrollments, total });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch enrollments.' });
  }
};
