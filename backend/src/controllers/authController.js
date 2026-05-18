import { validationResult } from 'express-validator';
import User from '../models/User.js';
import OTP from '../models/OTP.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt.js';
import { generateOTP } from '../utils/crypto.js';
import { sendOTPEmail, sendWelcomeEmail } from '../services/emailService.js';
import { analyzeLogin } from '../services/fraudDetection.js';
import logger from '../utils/logger.js';

// ─── Helpers ────────────────────────────────────────────────────────────────

const getClientIP = (req) =>
  req.headers['x-forwarded-for']?.split(',')[0] || req.socket.remoteAddress || '127.0.0.1';

const issueTokens = (user) => {
  const payload = { userId: user._id.toString(), role: user.role, email: user.email };
  return {
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
  };
};

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

// ─── Register ────────────────────────────────────────────────────────────────

export const register = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { name, email, password, role } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ success: false, message: 'Email already registered.' });
    }

    // Only allow admin role creation if explicitly seeding
    const allowedRole = ['student', 'instructor'].includes(role) ? role : 'student';

    const user = await User.create({ name, email, password, role: allowedRole });

    // Send OTP
    const otpCode = generateOTP(6);
    await OTP.create({ email, code: otpCode, purpose: 'email_verification' });
    await sendOTPEmail(email, otpCode, 'email_verification');

    logger.info(`New user registered: ${email}`);

    res.status(201).json({
      success: true,
      message: 'Registration successful. Please check your email for the OTP.',
      userId: user._id,
    });
  } catch (error) {
    logger.error(`Register error: ${error.message}`);
    res.status(500).json({ success: false, message: 'Server error during registration.' });
  }
};

// ─── Verify OTP ───────────────────────────────────────────────────────────────

export const verifyOTP = async (req, res) => {
  try {
    const { email, code, purpose = 'email_verification' } = req.body;

    const otpRecord = await OTP.findOne({ email, purpose, isUsed: false });
    if (!otpRecord) {
      return res.status(400).json({ success: false, message: 'No pending OTP found. Request a new one.' });
    }

    if (new Date() > otpRecord.expiresAt) {
      await OTP.deleteOne({ _id: otpRecord._id });
      return res.status(400).json({ success: false, message: 'OTP expired. Request a new one.' });
    }

    if (otpRecord.attempts >= otpRecord.maxAttempts) {
      return res.status(429).json({ success: false, message: 'Too many failed attempts. Request a new OTP.' });
    }

    if (otpRecord.code !== code) {
      await OTP.findByIdAndUpdate(otpRecord._id, { $inc: { attempts: 1 } });
      return res.status(400).json({ success: false, message: 'Invalid OTP.' });
    }

    // Mark OTP used
    await OTP.findByIdAndUpdate(otpRecord._id, { isUsed: true });

    if (purpose === 'email_verification') {
      await User.findOneAndUpdate({ email }, { isVerified: true });
      const user = await User.findOne({ email });
      await sendWelcomeEmail(email, user.name);
    }

    res.json({ success: true, message: 'OTP verified successfully.' });
  } catch (error) {
    logger.error(`VerifyOTP error: ${error.message}`);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ─── Resend OTP ───────────────────────────────────────────────────────────────

export const resendOTP = async (req, res) => {
  try {
    const { email, purpose = 'email_verification' } = req.body;

    await OTP.deleteMany({ email, purpose });

    const otpCode = generateOTP(6);
    await OTP.create({ email, code: otpCode, purpose });
    await sendOTPEmail(email, otpCode, purpose);

    res.json({ success: true, message: 'New OTP sent to your email.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to resend OTP.' });
  }
};

// ─── Login ────────────────────────────────────────────────────────────────────

export const login = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { email, password, deviceFingerprint } = req.body;
    const ipAddress = getClientIP(req);

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if (user.isBlocked) {
      return res.status(403).json({ success: false, message: 'Account blocked. Contact support.' });
    }

    if (!user.isVerified) {
      return res.status(403).json({
        success: false,
        message: 'Email not verified. Check your inbox.',
        requiresVerification: true,
      });
    }

    // Fraud analysis (async, non-blocking)
    analyzeLogin({
      userId: user._id,
      ipAddress,
      deviceFingerprint: deviceFingerprint || 'unknown',
      userAgent: req.headers['user-agent'],
    }).catch(logger.error);

    // Register device if new
    const knownFingerprints = user.deviceIds.map((d) => d.fingerprint);
    if (deviceFingerprint && !knownFingerprints.includes(deviceFingerprint)) {
      if (user.deviceIds.length >= parseInt(process.env.MAX_DEVICES || '3')) {
        user.deviceIds.shift(); // Remove oldest device
      }
      user.deviceIds.push({
        fingerprint: deviceFingerprint,
        label: req.headers['user-agent']?.substring(0, 60) || 'Unknown Device',
        lastUsed: new Date(),
      });
      await user.save();
    }

    const { accessToken, refreshToken } = issueTokens(user);

    // Store refresh token hash
    await User.findByIdAndUpdate(user._id, { refreshToken });

    res.cookie('refreshToken', refreshToken, cookieOptions);

    logger.info(`User logged in: ${email} from ${ipAddress}`);

    res.json({
      success: true,
      message: 'Login successful.',
      accessToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        hasFaceRegistered: user.hasFaceRegistered,
        avatar: user.avatar,
      },
    });
  } catch (error) {
    logger.error(`Login error: ${error.message}`);
    res.status(500).json({ success: false, message: 'Server error during login.' });
  }
};

// ─── Refresh Token ────────────────────────────────────────────────────────────

export const refreshToken = async (req, res) => {
  try {
    const token = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!token) {
      return res.status(401).json({ success: false, message: 'No refresh token.' });
    }

    const decoded = verifyRefreshToken(token);
    const user = await User.findById(decoded.userId).select('+refreshToken');

    if (!user || user.refreshToken !== token) {
      return res.status(401).json({ success: false, message: 'Invalid refresh token.' });
    }

    const { accessToken, refreshToken: newRefresh } = issueTokens(user);
    await User.findByIdAndUpdate(user._id, { refreshToken: newRefresh });
    res.cookie('refreshToken', newRefresh, cookieOptions);

    res.json({ success: true, accessToken });
  } catch (error) {
    res.status(401).json({ success: false, message: 'Invalid or expired refresh token.' });
  }
};

// ─── Logout ───────────────────────────────────────────────────────────────────

export const logout = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.userId, {
      refreshToken: null,
      currentSessionDevice: null,
    });
    res.clearCookie('refreshToken');
    res.json({ success: true, message: 'Logged out successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ─── Get Profile ──────────────────────────────────────────────────────────────

export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-faceEmbedding');
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ─── Register Face ────────────────────────────────────────────────────────────

export const registerFace = async (req, res) => {
  try {
    const { faceEmbedding } = req.body;
    if (!faceEmbedding || !Array.isArray(faceEmbedding)) {
      return res.status(400).json({ success: false, message: 'Invalid face embedding data.' });
    }

    const { encrypt } = await import('../utils/crypto.js');
    const encrypted = encrypt(faceEmbedding);

    await User.findByIdAndUpdate(req.userId, {
      faceEmbedding: encrypted,
      hasFaceRegistered: true,
    });

    res.json({ success: true, message: 'Face registered successfully.' });
  } catch (error) {
    logger.error(`registerFace error: ${error.message}`);
    res.status(500).json({ success: false, message: 'Failed to register face.' });
  }
};

// ─── Verify Face ────────────────────────────────────────────────────────────

export const verifyFace = async (req, res) => {
  try {
    const { faceEmbedding } = req.body;
    if (!faceEmbedding || !Array.isArray(faceEmbedding)) {
      return res.status(400).json({ success: false, message: 'Invalid face data.' });
    }

    const user = await User.findById(req.userId).select('+faceEmbedding');
    if (!user || !user.faceEmbedding) {
      return res.status(400).json({ success: false, message: 'No registered face found.' });
    }

    const { decrypt, cosineSimilarity } = await import('../utils/crypto.js');
    const storedEmbedding = decrypt(user.faceEmbedding);
    
    const similarity = cosineSimilarity(storedEmbedding, faceEmbedding);
    const matched = similarity >= 0.85; // 85% threshold

    res.json({ success: true, matched, similarity: Math.round(similarity * 100) });
  } catch (error) {
    logger.error(`verifyFace error: ${error.message}`);
    res.status(500).json({ success: false, message: 'Face verification failed.' });
  }
};

