import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import { authAPI } from '../utils/api.js';
import { setCredentials } from '../store/authSlice.js';
import { getDeviceFingerprint } from '../utils/deviceFingerprint.js';

export default function Login() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const fingerprint = await getDeviceFingerprint();
      const { data } = await authAPI.login({ ...form, deviceFingerprint: fingerprint });
      dispatch(setCredentials({ user: data.user, accessToken: data.accessToken }));
      toast.success(`Welcome back, ${data.user.name}!`);
      navigate(data.user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      const msg = err.response?.data?.message || 'Login failed.';
      toast.error(msg);
      if (err.response?.data?.requiresVerification) {
        navigate('/verify-otp', { state: { email: form.email } });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-brand flex-col justify-center items-center p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10"
          style={{ backgroundImage: 'radial-gradient(circle at 30% 50%, white 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
        <div className="relative z-10 text-center">
          <div className="text-6xl font-black text-white mb-6">🔐</div>
          <h1 className="text-4xl font-black text-white mb-4">SecureMeet</h1>
          <p className="text-indigo-100 text-lg max-w-sm leading-relaxed">
            AI-powered secure video conferencing for paid online workshops and courses.
          </p>
          <div className="mt-10 grid grid-cols-1 gap-4 max-w-xs mx-auto">
            {[
              { icon: '🛡️', text: 'Multi-layer security' },
              { icon: '🤖', text: 'AI fraud detection' },
              { icon: '📹', text: 'HD video conferencing' },
              { icon: '🔑', text: 'Tokenized access' },
            ].map((f) => (
              <div key={f.text} className="flex items-center gap-3 bg-white/10 rounded-xl p-3 text-white text-sm">
                <span className="text-xl">{f.icon}</span>
                <span className="font-medium">{f.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md animate-slide-up">
          <div className="mb-8 text-center lg:text-left">
            <div className="text-3xl font-black text-white mb-1">Welcome back</div>
            <p className="text-slate-400">Sign in to your SecureMeet account</p>
          </div>

          <form onSubmit={submit} className="space-y-5">
            <div>
              <label className="input-label">Email address</label>
              <input name="email" type="email" value={form.email} onChange={handle}
                className="input" placeholder="you@example.com" required />
            </div>

            <div>
              <label className="input-label">Password</label>
              <div className="relative">
                <input name="password" type={showPass ? 'text' : 'password'}
                  value={form.password} onChange={handle}
                  className="input pr-12" placeholder="••••••••" required />
                <button type="button" onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-sm">
                  {showPass ? '🙈' : '👁️'}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full py-3">
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Signing in…
                </span>
              ) : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-slate-400">
            Don't have an account?{' '}
            <Link to="/register" className="text-brand-400 hover:text-brand-300 font-medium">
              Create one
            </Link>
          </div>

          <div className="mt-4 p-3 rounded-xl bg-surface-50 border border-surface-100 text-xs text-slate-500 text-center">
            🔒 Your session is protected by AI fraud detection and device binding
          </div>
        </div>
      </div>
    </div>
  );
}
