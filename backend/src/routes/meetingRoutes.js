import express from 'express';
import {
  createMeeting, getMeetings, generateJoinToken,
  validateJoinToken, endMeeting, getAllMeetings,
} from '../controllers/meetingController.js';
import authenticate from '../middleware/auth.js';
import { isInstructor, isAdmin } from '../middleware/rbac.js';
import { meetingLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

router.post('/', authenticate, isInstructor, createMeeting);
router.get('/all', authenticate, isAdmin, getAllMeetings);
router.get('/course/:courseId', authenticate, getMeetings);
router.get('/:meetingId/join-token', authenticate, meetingLimiter, generateJoinToken);
router.post('/validate-token', meetingLimiter, validateJoinToken);
router.patch('/:meetingId/end', authenticate, endMeeting);

export default router;
