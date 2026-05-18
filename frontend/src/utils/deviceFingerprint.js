import FingerprintJS from '@fingerprintjs/fingerprintjs';

let cachedFingerprint = null;

/**
 * Get a stable browser fingerprint (cached after first call)
 */
export const getDeviceFingerprint = async () => {
  if (cachedFingerprint) return cachedFingerprint;
  try {
    const fp = await FingerprintJS.load();
    const result = await fp.get();
    cachedFingerprint = result.visitorId;
    return cachedFingerprint;
  } catch {
    // Fallback: generate a persistent ID stored in localStorage
    const stored = localStorage.getItem('sm_device_id');
    if (stored) { cachedFingerprint = stored; return stored; }
    const id = crypto.randomUUID?.() || Math.random().toString(36).substring(2);
    localStorage.setItem('sm_device_id', id);
    cachedFingerprint = id;
    return id;
  }
};

/**
 * Get basic device info for logging
 */
export const getDeviceInfo = () => ({
  userAgent: navigator.userAgent,
  platform: navigator.platform,
  language: navigator.language,
  screenWidth: window.screen.width,
  screenHeight: window.screen.height,
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  cores: navigator.hardwareConcurrency,
  memory: navigator.deviceMemory,
});
