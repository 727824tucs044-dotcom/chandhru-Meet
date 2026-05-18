import jwt from 'jsonwebtoken';
import { JWT_ACCESS_EXPIRY, JWT_REFRESH_EXPIRY, MEETING_TOKEN_EXPIRY } from '../config/constants.js';

/**
 * Sign a short-lived access token
 */
export const signAccessToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_ACCESS_SECRET, {
    expiresIn: JWT_ACCESS_EXPIRY,
    issuer: 'securemeet',
  });
};

/**
 * Sign a long-lived refresh token
 */
export const signRefreshToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: JWT_REFRESH_EXPIRY,
    issuer: 'securemeet',
  });
};

/**
 * Sign a meeting-specific join token — single use, tied to userId + meetingId
 */
export const signMeetingToken = (payload) => {
  return jwt.sign(
    { ...payload, type: 'meeting_join' },
    process.env.JWT_MEETING_SECRET,
    { expiresIn: MEETING_TOKEN_EXPIRY, issuer: 'securemeet' }
  );
};

/**
 * Verify access token
 */
export const verifyAccessToken = (token) => {
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET, {
    issuer: 'securemeet',
  });
};

/**
 * Verify refresh token
 */
export const verifyRefreshToken = (token) => {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET, {
    issuer: 'securemeet',
  });
};

/**
 * Verify meeting join token
 */
export const verifyMeetingToken = (token) => {
  const decoded = jwt.verify(token, process.env.JWT_MEETING_SECRET, {
    issuer: 'securemeet',
  });
  if (decoded.type !== 'meeting_join') {
    throw new Error('Invalid token type');
  }
  return decoded;
};

/**
 * Decode without verification (for logging purposes only)
 */
export const decodeToken = (token) => jwt.decode(token);
