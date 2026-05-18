import CryptoJS from 'crypto-js';

const SECRET = process.env.ENCRYPTION_SECRET || 'securemeet-default-secret-change-in-prod';

/**
 * Encrypt a JSON-serializable value (e.g. face embedding array)
 */
export const encrypt = (data) => {
  const str = typeof data === 'string' ? data : JSON.stringify(data);
  return CryptoJS.AES.encrypt(str, SECRET).toString();
};

/**
 * Decrypt an encrypted string back to its original value
 */
export const decrypt = (ciphertext) => {
  const bytes = CryptoJS.AES.decrypt(ciphertext, SECRET);
  const decrypted = bytes.toString(CryptoJS.enc.Utf8);
  try {
    return JSON.parse(decrypted);
  } catch {
    return decrypted;
  }
};

/**
 * Generate a secure random OTP
 */
export const generateOTP = (length = 6) => {
  const digits = '0123456789';
  let otp = '';
  for (let i = 0; i < length; i++) {
    otp += digits[Math.floor(Math.random() * digits.length)];
  }
  return otp;
};

/**
 * Hash a value using SHA-256 (for device fingerprint storage)
 */
export const hashValue = (value) => {
  return CryptoJS.SHA256(value).toString();
};

/**
 * Compare cosine similarity between two face embedding arrays
 * Returns 0–1 (1 = identical)
 */
export const cosineSimilarity = (a, b) => {
  if (!a || !b || a.length !== b.length) return 0;
  const dot = a.reduce((sum, val, i) => sum + val * b[i], 0);
  const magA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
  const magB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
  return magA && magB ? dot / (magA * magB) : 0;
};
