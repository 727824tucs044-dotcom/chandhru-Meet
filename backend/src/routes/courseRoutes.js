import express from 'express';
import {
  createCourse, getCourses, getCourse, updateCourse, deleteCourse,
} from '../controllers/courseController.js';
import authenticate from '../middleware/auth.js';
import { isInstructor, isAdmin } from '../middleware/rbac.js';
import { apiLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

router.get('/', apiLimiter, getCourses);
router.get('/:id', apiLimiter, getCourse);
router.post('/', authenticate, isInstructor, createCourse);
router.put('/:id', authenticate, isInstructor, updateCourse);
router.delete('/:id', authenticate, isInstructor, deleteCourse);

export default router;
