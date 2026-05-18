import express from 'express';
import { body } from 'express-validator';
import {
  register, login, verifyOTP, resendOTP,
  refreshToken, logout, getProfile, registerFace, verifyFace
} from '../controllers/authController.js';
import authenticate from '../middleware/auth.js';
import { authLimiter, otpLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

router.post('/register', authLimiter, [
  body('name').trim().notEmpty().withMessage('Name required'),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }).withMessage('Min 8 chars'),
  body('role').optional().isIn(['student', 'instructor']),
], register);

router.post('/login', authLimiter, [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
], login);

router.post('/verify-otp', otpLimiter, verifyOTP);
router.post('/resend-otp', otpLimiter, resendOTP);
router.post('/refresh-token', refreshToken);
router.post('/logout', authenticate, logout);
router.get('/profile', authenticate, getProfile);
router.post('/register-face', authenticate, registerFace);
router.post('/verify-face', authenticate, verifyFace);

export default router;
