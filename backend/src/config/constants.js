// Application-wide constants

export const ROLES = {
  ADMIN: 'admin',
  INSTRUCTOR: 'instructor',
  STUDENT: 'student',
};

export const PAYMENT_STATUS = {
  PENDING: 'pending',
  COMPLETED: 'completed',
  FAILED: 'failed',
  REFUNDED: 'refunded',
};

export const MEETING_STATUS = {
  SCHEDULED: 'scheduled',
  ACTIVE: 'active',
  ENDED: 'ended',
  CANCELLED: 'cancelled',
};

export const FRAUD_SEVERITY = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical',
};

export const FRAUD_TYPES = {
  MULTIPLE_DEVICES: 'multiple_devices',
  IP_SWITCHING: 'ip_switching',
  GEO_ANOMALY: 'geo_anomaly',
  TOKEN_REUSE: 'token_reuse',
  FACE_MISMATCH: 'face_mismatch',
  SIMULTANEOUS_LOGIN: 'simultaneous_login',
};

export const OTP_EXPIRY_MINUTES = 10;
export const JWT_ACCESS_EXPIRY = '15m';
export const JWT_REFRESH_EXPIRY = '7d';
export const MEETING_TOKEN_EXPIRY = '2h';
export const MAX_DEVICES_PER_USER = 2;
export const SUSPICIOUS_IP_DISTANCE_KM = 500;
export const SUSPICIOUS_LOGIN_INTERVAL_MINUTES = 30;

export const STUN_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];
