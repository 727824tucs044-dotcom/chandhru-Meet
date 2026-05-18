import express from 'express';
import {
  enrollCourse, getMyEnrollments, checkEnrollment, getAllEnrollments,
} from '../controllers/enrollmentController.js';
import authenticate from '../middleware/auth.js';
import { isAdmin } from '../middleware/rbac.js';

const router = express.Router();

router.post('/', authenticate, enrollCourse);
router.get('/mine', authenticate, getMyEnrollments);
router.get('/check/:courseId', authenticate, checkEnrollment);
router.get('/all', authenticate, isAdmin, getAllEnrollments);

export default router;
