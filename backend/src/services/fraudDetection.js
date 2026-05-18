import geoip from 'geoip-lite';
import FraudLog from '../models/FraudLog.js';
import User from '../models/User.js';
import { FRAUD_TYPES, FRAUD_SEVERITY, SUSPICIOUS_IP_DISTANCE_KM, SUSPICIOUS_LOGIN_INTERVAL_MINUTES } from '../config/constants.js';
import logger from '../utils/logger.js';
import { sendFraudAlert } from './emailService.js';

/**
 * Calculate great-circle distance between two coordinates (Haversine formula)
 */
const haversineDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

/**
 * Get geolocation from IP
 */
export const getGeoLocation = (ip) => {
  const cleanIp = ip === '::1' || ip === '127.0.0.1' ? '8.8.8.8' : ip;
  const geo = geoip.lookup(cleanIp);
  return geo
    ? {
        city: geo.city || 'Unknown',
        country: geo.country || 'Unknown',
        lat: geo.ll?.[0] || 0,
        lon: geo.ll?.[1] || 0,
      }
    : { city: 'Unknown', country: 'Unknown', lat: 0, lon: 0 };
};

/**
 * Log a fraud event and optionally notify admin
 */
export const logFraud = async ({
  userId,
  type,
  severity,
  ipAddress,
  deviceInfo = {},
  description,
  metadata = {},
  meetingId = null,
}) => {
  try {
    const location = getGeoLocation(ipAddress);

    const fraudLog = await FraudLog.create({
      userId,
      type,
      severity,
      ipAddress,
      deviceInfo,
      location,
      description,
      metadata,
      meetingId,
    });

    logger.warn(`[FRAUD] ${severity.toUpperCase()} — ${type} — User: ${userId} — ${description}`);

    // If high/critical severity, flag user and notify admin
    if (severity === FRAUD_SEVERITY.HIGH || severity === FRAUD_SEVERITY.CRITICAL) {
      await User.findByIdAndUpdate(userId, {
        isSuspicious: true,
        suspiciousReason: description,
      });

      // Find admin emails
      const admins = await User.find({ role: 'admin' }).select('email').limit(5);
      for (const admin of admins) {
        await sendFraudAlert(admin.email, {
          userId,
          type,
          severity,
          ipAddress,
          description,
        });
      }
    }

    return fraudLog;
  } catch (error) {
    logger.error(`Failed to log fraud: ${error.message}`);
  }
};

/**
 * Analyze a login event for suspicious activity
 */
export const analyzeLogin = async ({ userId, ipAddress, deviceFingerprint, userAgent }) => {
  try {
    const user = await User.findById(userId);
    if (!user) return;

    const newLocation = getGeoLocation(ipAddress);
    const alerts = [];

    // Check geo-distance anomaly
    if (
      user.lastLoginIP &&
      user.lastLoginLocation?.lat &&
      user.lastLoginAt
    ) {
      const minutesSinceLastLogin =
        (Date.now() - new Date(user.lastLoginAt).getTime()) / 60000;
      const distance = haversineDistance(
        user.lastLoginLocation.lat,
        user.lastLoginLocation.lon,
        newLocation.lat,
        newLocation.lon
      );

      if (
        distance > SUSPICIOUS_IP_DISTANCE_KM &&
        minutesSinceLastLogin < SUSPICIOUS_LOGIN_INTERVAL_MINUTES
      ) {
        alerts.push({
          type: FRAUD_TYPES.GEO_ANOMALY,
          severity: FRAUD_SEVERITY.HIGH,
          description: `Login from ${newLocation.city}, ${newLocation.country} (${Math.round(distance)}km from last login in ${user.lastLoginLocation.city}) within ${Math.round(minutesSinceLastLogin)} minutes.`,
          metadata: { distance, minutesSinceLastLogin, previousLocation: user.lastLoginLocation },
        });
      }
    }

    // Check for simultaneous different devices (not in registered devices)
    const knownFingerprints = user.deviceIds.map((d) => d.fingerprint);
    if (deviceFingerprint && !knownFingerprints.includes(deviceFingerprint)) {
      if (user.currentSessionDevice && user.currentSessionDevice !== deviceFingerprint) {
        alerts.push({
          type: FRAUD_TYPES.MULTIPLE_DEVICES,
          severity: FRAUD_SEVERITY.MEDIUM,
          description: `Login from unrecognized device while another session is active.`,
          metadata: { newFingerprint: deviceFingerprint, activeFingerprint: user.currentSessionDevice },
        });
      }
    }

    // Log all alerts
    for (const alert of alerts) {
      await logFraud({
        userId,
        ipAddress,
        deviceInfo: { fingerprint: deviceFingerprint, userAgent },
        ...alert,
      });
    }

    // Update user login info
    await User.findByIdAndUpdate(userId, {
      lastLoginAt: new Date(),
      lastLoginIP: ipAddress,
      lastLoginLocation: newLocation,
      currentSessionDevice: deviceFingerprint,
    });

    return { alerts, location: newLocation };
  } catch (error) {
    logger.error(`analyzeLogin error: ${error.message}`);
  }
};

/**
 * Detect rapid IP switching (called when joining a meeting)
 */
export const detectRapidIPSwitch = async ({ userId, ipAddress, meetingId }) => {
  const recentLogs = await FraudLog.find({
    userId,
    createdAt: { $gte: new Date(Date.now() - 10 * 60 * 1000) }, // last 10 mins
    type: FRAUD_TYPES.IP_SWITCHING,
  }).countDocuments();

  if (recentLogs >= 3) {
    await logFraud({
      userId,
      type: FRAUD_TYPES.IP_SWITCHING,
      severity: FRAUD_SEVERITY.CRITICAL,
      ipAddress,
      description: `Rapid IP switching detected — ${recentLogs + 1} different IPs in 10 minutes during meeting.`,
      meetingId,
    });
    return true;
  }

  return false;
};
