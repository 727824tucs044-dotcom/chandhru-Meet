import express from 'express';
import {
  getDashboardStats, getUsers, blockUser,
  getFraudLogs, resolveFraudLog, getAttendanceReport,
} from '../controllers/adminController.js';
import authenticate from '../middleware/auth.js';
import { isAdmin } from '../middleware/rbac.js';

const router = express.Router();

// All admin routes require authentication + admin role
router.use(authenticate, isAdmin);

router.get('/stats', getDashboardStats);
router.get('/users', getUsers);
router.patch('/users/:userId/block', blockUser);
router.get('/fraud-logs', getFraudLogs);
router.patch('/fraud-logs/:logId/resolve', resolveFraudLog);
router.get('/attendance', getAttendanceReport);

export default router;
