import nodemailer from 'nodemailer';
import logger from '../utils/logger.js';

const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

const baseTemplate = (content) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: 'Segoe UI', sans-serif; background: #0f172a; color: #e2e8f0; margin: 0; padding: 0; }
    .container { max-width: 580px; margin: 40px auto; background: #1e293b; border-radius: 16px; overflow: hidden; }
    .header { background: linear-gradient(135deg, #6366f1, #8b5cf6); padding: 32px; text-align: center; }
    .header h1 { margin: 0; color: #fff; font-size: 28px; letter-spacing: -0.5px; }
    .header p { margin: 4px 0 0; color: rgba(255,255,255,0.8); font-size: 14px; }
    .body { padding: 32px; }
    .otp-box { background: #0f172a; border: 1px solid #334155; border-radius: 12px; padding: 24px; text-align: center; margin: 24px 0; }
    .otp-code { font-size: 48px; font-weight: 700; letter-spacing: 12px; color: #818cf8; font-family: monospace; }
    .otp-note { font-size: 13px; color: #94a3b8; margin-top: 8px; }
    .btn { display: inline-block; background: linear-gradient(135deg, #6366f1, #8b5cf6); color: #fff; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; margin-top: 16px; }
    .footer { padding: 20px 32px; border-top: 1px solid #334155; font-size: 12px; color: #64748b; text-align: center; }
    p { line-height: 1.7; color: #cbd5e1; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🔐 SecureMeet</h1>
      <p>Secure Video Conferencing for Learning</p>
    </div>
    <div class="body">${content}</div>
    <div class="footer">
      &copy; ${new Date().getFullYear()} SecureMeet. All rights reserved.<br>
      If you didn't request this, please ignore this email.
    </div>
  </div>
</body>
</html>`;

export const sendOTPEmail = async (email, otp, purpose = 'email_verification') => {
  const purposeLabels = {
    email_verification: 'Email Verification',
    password_reset: 'Password Reset',
    meeting_auth: 'Meeting Authentication',
  };

  const content = `
    <h2 style="margin:0 0 16px;color:#f1f5f9">${purposeLabels[purpose] || 'Verification'}</h2>
    <p>Hello! Use the OTP below to complete your <strong>${purposeLabels[purpose]}</strong>.</p>
    <div class="otp-box">
      <div class="otp-code">${otp}</div>
      <div class="otp-note">This code expires in <strong>10 minutes</strong>. Do not share it with anyone.</div>
    </div>
    <p style="font-size:13px;color:#64748b">If you did not request this, please secure your account immediately.</p>
  `;

  try {
    const transporter = createTransporter();
    await transporter.sendMail({
      from: `"SecureMeet" <${process.env.SMTP_USER}>`,
      to: email,
      subject: `[SecureMeet] Your ${purposeLabels[purpose]} OTP`,
      html: baseTemplate(content),
    });
    logger.info(`OTP email sent to ${email} for ${purpose}`);
    return true;
  } catch (error) {
    logger.error(`Failed to send OTP email to ${email}: ${error.message}`);
    return false;
  }
};

export const sendWelcomeEmail = async (email, name) => {
  const content = `
    <h2 style="margin:0 0 16px;color:#f1f5f9">Welcome to SecureMeet, ${name}! 🎉</h2>
    <p>Your account has been successfully verified. You now have access to secure, AI-powered video conferencing for your courses.</p>
    <p>Here's what you can do:</p>
    <ul style="color:#94a3b8;line-height:2">
      <li>Enroll in paid courses and workshops</li>
      <li>Join secure video meetings with face verification</li>
      <li>Track your attendance and progress</li>
    </ul>
    <a href="${process.env.FRONTEND_URL}/dashboard" class="btn">Go to Dashboard →</a>
  `;

  try {
    const transporter = createTransporter();
    await transporter.sendMail({
      from: `"SecureMeet" <${process.env.SMTP_USER}>`,
      to: email,
      subject: `Welcome to SecureMeet!`,
      html: baseTemplate(content),
    });
    logger.info(`Welcome email sent to ${email}`);
  } catch (error) {
    logger.error(`Failed to send welcome email: ${error.message}`);
  }
};

export const sendMeetingInvite = async (email, name, meetingDetails, joinToken) => {
  const joinUrl = `${process.env.FRONTEND_URL}/join?token=${joinToken}`;
  const content = `
    <h2 style="margin:0 0 16px;color:#f1f5f9">Meeting Invitation 📹</h2>
    <p>Hello <strong>${name}</strong>, you have been invited to join a meeting.</p>
    <div class="otp-box">
      <div style="font-size:18px;font-weight:700;color:#818cf8;margin-bottom:8px">${meetingDetails.title}</div>
      <div style="color:#94a3b8;font-size:14px">📅 ${new Date(meetingDetails.scheduledAt).toLocaleString()}</div>
      <div style="color:#94a3b8;font-size:14px;margin-top:4px">⏱ ${meetingDetails.durationMinutes} minutes</div>
    </div>
    <p style="font-size:13px;color:#f59e0b">⚠ This link is personal. Do not share it — unauthorized access is blocked by AI security.</p>
    <a href="${joinUrl}" class="btn">Join Meeting →</a>
  `;

  try {
    const transporter = createTransporter();
    await transporter.sendMail({
      from: `"SecureMeet" <${process.env.SMTP_USER}>`,
      to: email,
      subject: `[SecureMeet] Meeting Invite: ${meetingDetails.title}`,
      html: baseTemplate(content),
    });
    logger.info(`Meeting invite sent to ${email}`);
  } catch (error) {
    logger.error(`Failed to send meeting invite: ${error.message}`);
  }
};

export const sendFraudAlert = async (adminEmail, fraudDetails) => {
  const content = `
    <h2 style="margin:0 0 16px;color:#ef4444">🚨 Fraud Alert Detected</h2>
    <p>A suspicious activity has been flagged by the SecureMeet AI security system.</p>
    <div class="otp-box">
      <div style="color:#ef4444;font-weight:700;font-size:16px">${fraudDetails.type.replace(/_/g, ' ').toUpperCase()}</div>
      <div style="color:#94a3b8;margin-top:8px">User: ${fraudDetails.userId}</div>
      <div style="color:#94a3b8">IP: ${fraudDetails.ipAddress}</div>
      <div style="color:#94a3b8">Severity: <span style="color:#f59e0b">${fraudDetails.severity}</span></div>
      <div style="color:#94a3b8;margin-top:8px">${fraudDetails.description}</div>
    </div>
    <a href="${process.env.FRONTEND_URL}/admin/fraud-logs" class="btn">View in Dashboard →</a>
  `;

  try {
    const transporter = createTransporter();
    await transporter.sendMail({
      from: `"SecureMeet Security" <${process.env.SMTP_USER}>`,
      to: adminEmail,
      subject: `[ALERT] Fraud Detected — SecureMeet`,
      html: baseTemplate(content),
    });
  } catch (error) {
    logger.error(`Failed to send fraud alert: ${error.message}`);
  }
};
