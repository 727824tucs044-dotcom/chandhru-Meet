import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { meetingAPI } from '../utils/api.js';
import { selectIsAuthenticated, selectUser } from '../store/authSlice.js';

export default function JoinGate() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isAuth = useSelector(selectIsAuthenticated);
  const user = useSelector(selectUser);
  const token = searchParams.get('token');

  const [status, setStatus] = useState('validating'); // validating | invalid | verified
  const [meeting, setMeeting] = useState(null);

  useEffect(() => {
    if (!token) { setStatus('invalid'); return; }
    if (!isAuth) {
      navigate('/login', { state: { from: `/join?token=${token}` } });
      return;
    }
    validate();
  }, [token, isAuth]);

  const validate = async () => {
    try {
      const { data } = await meetingAPI.validateToken(token);
      setMeeting(data.meeting);
      setStatus('verified');
      if (data.requiresFaceVerification) {
        navigate('/face-verify', {
          state: { token, meetingId: data.meeting.meetingId, mode: 'verify' },
        });
      } else {
        navigate(`/meeting/${data.meeting.meetingId}`, { state: { token } });
      }
    } catch (err) {
      setStatus('invalid');
      toast.error(err.response?.data?.message || 'Invalid or expired meeting token.');
    }
  };

  if (status === 'validating') return (
    <div className="min-h-screen bg-surface flex items-center justify-center">
      <div className="text-center animate-fade-in">
        <div className="w-16 h-16 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-6" />
        <h2 className="text-xl font-bold text-white mb-2">Validating Access</h2>
        <p className="text-slate-400 text-sm">Verifying your secure meeting token…</p>
      </div>
    </div>
  );

  if (status === 'invalid') return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-6">
      <div className="text-center max-w-md animate-slide-up">
        <div className="w-20 h-20 rounded-full bg-danger/15 flex items-center justify-center mx-auto mb-6">
          <span className="text-4xl">🚫</span>
        </div>
        <h1 className="text-3xl font-black text-white mb-3">Access Denied</h1>
        <p className="text-slate-400 mb-2">
          This meeting link is invalid, expired, or has already been used.
        </p>
        <p className="text-slate-500 text-sm mb-8">
          Meeting links are single-use and tied to your account. Request a new link from your instructor.
        </p>
        <div className="space-y-3">
          <button onClick={() => navigate('/dashboard')} className="btn-primary w-full py-3">
            Go to Dashboard
          </button>
          <button onClick={() => navigate('/login')} className="btn-secondary w-full py-2">
            Sign In to a Different Account
          </button>
        </div>
        <div className="mt-6 p-4 rounded-xl bg-surface-50 border border-surface-100 text-xs text-slate-500">
          🔐 SecureMeet prevents unauthorized access even if meeting links are shared.
          Only enrolled, verified users can join meetings.
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center">
      <div className="text-center">
        <div className="text-5xl mb-4">✅</div>
        <h2 className="text-xl font-bold text-white">Access Granted — Redirecting…</h2>
      </div>
    </div>
  );
}
