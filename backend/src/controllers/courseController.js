import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import { ROLES } from '../config/constants.js';
import logger from '../utils/logger.js';

// ─── Create Course ─────────────────────────────────────────────────────────

export const createCourse = async (req, res) => {
  try {
    const { title, description, price, category, schedule, maxEnrollments, level, language } = req.body;

    const course = await Course.create({
      title,
      description,
      price,
      category,
      schedule: schedule || [],
      maxEnrollments: maxEnrollments || 100,
      level: level || 'beginner',
      language: language || 'English',
      instructorId: req.userId,
    });

    res.status(201).json({ success: true, message: 'Course created.', course });
  } catch (error) {
    logger.error(`createCourse error: ${error.message}`);
    res.status(500).json({ success: false, message: 'Failed to create course.' });
  }
};

// ─── Get All Courses ───────────────────────────────────────────────────────

export const getCourses = async (req, res) => {
  try {
    const { page = 1, limit = 12, category, search, level } = req.query;
    const query = { isActive: true };

    if (category) query.category = category;
    if (level) query.level = level;
    if (search) query.$text = { $search: search };

    // Instructors see own courses; admins see all
    if (req.user?.role === ROLES.INSTRUCTOR) {
      query.instructorId = req.userId;
    } else if (req.user?.role !== ROLES.ADMIN) {
      query.isPublished = true;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [courses, total] = await Promise.all([
      Course.find(query)
        .populate('instructorId', 'name email avatar')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Course.countDocuments(query),
    ]);

    res.json({
      success: true,
      courses,
      pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch courses.' });
  }
};

// ─── Get Single Course ─────────────────────────────────────────────────────

export const getCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id)
      .populate('instructorId', 'name email avatar');

    if (!course || !course.isActive) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    // Check enrollment status if user is logged in
    let isEnrolled = false;
    let enrollment = null;
    if (req.userId) {
      enrollment = await Enrollment.findOne({
        userId: req.userId,
        courseId: course._id,
        paymentStatus: 'completed',
      });
      isEnrolled = !!enrollment;
    }

    res.json({ success: true, course, isEnrolled, enrollment });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch course.' });
  }
};

// ─── Update Course ─────────────────────────────────────────────────────────

export const updateCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) return res.status(404).json({ success: false, message: 'Course not found.' });

    // Only instructor owner or admin
    if (
      req.user.role !== ROLES.ADMIN &&
      course.instructorId.toString() !== req.userId
    ) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const allowedFields = ['title', 'description', 'price', 'category', 'schedule',
      'maxEnrollments', 'level', 'language', 'isPublished', 'thumbnail', 'agenda'];
    const updates = {};
    allowedFields.forEach((f) => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

    const updated = await Course.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    res.json({ success: true, message: 'Course updated.', course: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update course.' });
  }
};

// ─── Delete Course ─────────────────────────────────────────────────────────

export const deleteCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) return res.status(404).json({ success: false, message: 'Course not found.' });

    if (req.user.role !== ROLES.ADMIN && course.instructorId.toString() !== req.userId) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    await Course.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ success: true, message: 'Course deactivated.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete course.' });
  }
};
