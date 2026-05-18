import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { authAPI } from '../utils/api.js';

const roles = [
  { value: 'student', label: '🎓 Student', desc: 'Enroll and attend paid courses' },
  { value: 'instructor', label: '🏫 Instructor', desc: 'Create courses and host meetings' },
];

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'student' });
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1); // 1: details, 2: role

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (form.password.length < 8) return toast.error('Password must be at least 8 characters.');
    setLoading(true);
    try {
      await authAPI.register(form);
      toast.success('Registered! Check your email for the verification OTP.');
      navigate('/verify-otp', { state: { email: form.email, purpose: 'email_verification' } });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-surface">
      <div className="w-full max-w-lg animate-slide-up">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-brand mb-4 shadow-glow-brand">
            <span className="text-2xl">🔐</span>
          </div>
          <h1 className="text-3xl font-black text-white">Create Account</h1>
          <p className="text-slate-400 mt-1">Join SecureMeet to access paid courses</p>
        </div>

        <div className="card p-8">
          {/* Step indicator */}
          <div className="flex items-center gap-3 mb-6">
            {[1, 2].map((s) => (
              <React.Fragment key={s}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all
                  ${step >= s ? 'bg-brand-500 text-white' : 'bg-surface-100 text-slate-400'}`}>
                  {s}
                </div>
                {s < 2 && <div className={`flex-1 h-0.5 rounded transition-all ${step > s ? 'bg-brand-500' : 'bg-surface-100'}`} />}
              </React.Fragment>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-4">
            {step === 1 && (
              <>
                <div>
                  <label className="input-label">Full Name</label>
                  <input name="name" value={form.name} onChange={handle}
                    className="input" placeholder="John Smith" required />
                </div>
                <div>
                  <label className="input-label">Email Address</label>
                  <input name="email" type="email" value={form.email} onChange={handle}
                    className="input" placeholder="you@example.com" required />
                </div>
                <div>
                  <label className="input-label">Password</label>
                  <input name="password" type="password" value={form.password} onChange={handle}
                    className="input" placeholder="Min 8 characters" required />
                </div>
                <button type="button" onClick={() => {
                  if (!form.name || !form.email || !form.password) return toast.error('Fill all fields.');
                  setStep(2);
                }} className="btn-primary w-full py-3">
                  Continue →
                </button>
              </>
            )}

            {step === 2 && (
              <>
                <p className="text-sm text-slate-400 mb-2">Select your role:</p>
                <div className="space-y-3">
                  {roles.map((r) => (
                    <label key={r.value} className={`flex items-center gap-4 p-4 rounded-xl border cursor-pointer transition-all
                      ${form.role === r.value
                        ? 'border-brand-500 bg-brand-500/10'
                        : 'border-surface-100 bg-surface hover:border-surface-200'}`}>
                      <input type="radio" name="role" value={r.value}
                        checked={form.role === r.value} onChange={handle} className="hidden" />
                      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center
                        ${form.role === r.value ? 'border-brand-500' : 'border-slate-600'}`}>
                        {form.role === r.value && <div className="w-2 h-2 rounded-full bg-brand-500" />}
                      </div>
                      <div>
                        <div className="font-medium text-white">{r.label}</div>
                        <div className="text-xs text-slate-400">{r.desc}</div>
                      </div>
                    </label>
                  ))}
                </div>
                <div className="flex gap-3 mt-4">
                  <button type="button" onClick={() => setStep(1)} className="btn-secondary flex-1 py-3">← Back</button>
                  <button type="submit" disabled={loading} className="btn-primary flex-1 py-3">
                    {loading ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Create Account'}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>

        <p className="text-center text-sm text-slate-400 mt-4">
          Already have an account?{' '}
          <Link to="/login" className="text-brand-400 hover:text-brand-300 font-medium">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
