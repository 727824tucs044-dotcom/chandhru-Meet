import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { authAPI } from '../utils/api.js';

export default function VerifyOTP() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const email = state?.email || '';
  const purpose = state?.purpose || 'email_verification';

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const refs = useRef([]);

  useEffect(() => {
    if (!email) navigate('/register');
  }, [email]);

  useEffect(() => {
    const t = setInterval(() => setCountdown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);

  const handleChange = (idx, val) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...otp];
    next[idx] = val;
    setOtp(next);
    if (val && idx < 5) refs.current[idx + 1]?.focus();
  };

  const handleKey = (idx, e) => {
    if (e.key === 'Backspace' && !otp[idx] && idx > 0) refs.current[idx - 1]?.focus();
  };

  const handlePaste = (e) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').substring(0, 6);
    if (text.length === 6) {
      setOtp(text.split(''));
      refs.current[5]?.focus();
    }
  };

  const submit = async () => {
    const code = otp.join('');
    if (code.length < 6) return toast.error('Enter all 6 digits.');
    setLoading(true);
    try {
      await authAPI.verifyOTP({ email, code, purpose });
      toast.success('Email verified! You can now log in.');
      navigate('/login');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid OTP.');
      setOtp(['', '', '', '', '', '']);
      refs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    if (countdown > 0) return;
    setResending(true);
    try {
      await authAPI.resendOTP({ email, purpose });
      toast.success('New OTP sent!');
      setCountdown(60);
    } catch {
      toast.error('Failed to resend OTP.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-surface">
      <div className="w-full max-w-md animate-slide-up">
        <div className="text-center mb-8">
          <div className="text-6xl mb-4">📬</div>
          <h1 className="text-3xl font-black text-white mb-2">Check your email</h1>
          <p className="text-slate-400">
            We sent a 6-digit code to <span className="text-brand-400 font-medium">{email}</span>
          </p>
        </div>

        <div className="card p-8">
          <div className="flex gap-3 justify-center mb-8" onPaste={handlePaste}>
            {otp.map((digit, idx) => (
              <input key={idx}
                ref={(el) => (refs.current[idx] = el)}
                type="text" inputMode="numeric" maxLength={1}
                value={digit}
                onChange={(e) => handleChange(idx, e.target.value)}
                onKeyDown={(e) => handleKey(idx, e)}
                className={`w-12 h-14 text-center text-2xl font-bold rounded-xl border bg-surface
                  transition-all outline-none
                  ${digit ? 'border-brand-500 text-brand-300' : 'border-surface-100 text-white'}
                  focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30`}
              />
            ))}
          </div>

          <button onClick={submit} disabled={loading} className="btn-primary w-full py-3 mb-4">
            {loading
              ? <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Verifying…
                </span>
              : '✓ Verify OTP'}
          </button>

          <div className="text-center">
            <button onClick={resend} disabled={countdown > 0 || resending}
              className="text-sm text-slate-400 hover:text-brand-400 disabled:cursor-not-allowed transition-colors">
              {countdown > 0
                ? `Resend in ${countdown}s`
                : resending ? 'Sending…' : 'Resend OTP'}
            </button>
          </div>
        </div>

        <p className="text-center text-xs text-slate-500 mt-4">
          Didn't get an email? Check spam, or try resending.
        </p>
      </div>
    </div>
  );
}
