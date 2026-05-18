import rateLimit from 'express-rate-limit';

const createLimiter = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message },
    skip: (req) => process.env.NODE_ENV === 'test',
  });

// General API limiter
export const apiLimiter = createLimiter(
  15 * 60 * 1000, // 15 minutes
  100,
  'Too many requests. Please try again after 15 minutes.'
);

// Strict auth limiter — login/register
export const authLimiter = createLimiter(
  15 * 60 * 1000,
  10,
  'Too many authentication attempts. Please try again after 15 minutes.'
);

// OTP verification limiter
export const otpLimiter = createLimiter(
  10 * 60 * 1000,
  5,
  'Too many OTP attempts. Please wait 10 minutes.'
);

// Meeting join limiter
export const meetingLimiter = createLimiter(
  5 * 60 * 1000,
  20,
  'Too many meeting join attempts.'
);
