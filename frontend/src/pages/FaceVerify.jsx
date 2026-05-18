import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import { selectUser } from '../store/authSlice.js';
import { updateUser } from '../store/authSlice.js';
import { setFaceVerified } from '../store/meetingSlice.js';
import { authAPI } from '../utils/api.js';
import {
  loadFaceModels, captureFromVideo, compareFaces, serializeDescriptor,
} from '../utils/faceVerification.js';

const STAGES = {
  LOADING: 'loading',
  CAMERA: 'camera',
  SCANNING: 'scanning',
  RESULT: 'result',
  REGISTER: 'register',
};

export default function FaceVerify() {
  const user = useSelector(selectUser);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { state } = useLocation();

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [stage, setStage] = useState(STAGES.LOADING);
  const [result, setResult] = useState(null);
  const [modelsReady, setModelsReady] = useState(false);

  const isRegistering = !user.hasFaceRegistered || state?.mode === 'register';
  const returnToken = state?.token;
  const returnMeetingId = state?.meetingId;

  useEffect(() => {
    const init = async () => {
      try {
        await loadFaceModels();
        setModelsReady(true);
        const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setStage(isRegistering ? STAGES.REGISTER : STAGES.CAMERA);
      } catch (err) {
        toast.error('Camera or model error: ' + err.message);
        setStage(STAGES.CAMERA);
      }
    };
    init();
    return () => streamRef.current?.getTracks().forEach(t => t.stop());
  }, []);

  const scan = async () => {
    setStage(STAGES.SCANNING);
    await new Promise(r => setTimeout(r, 1500));

    const descriptor = await captureFromVideo(videoRef.current);
    if (!descriptor) {
      toast.error('No face detected. Ensure good lighting and face the camera directly.');
      setStage(isRegistering ? STAGES.REGISTER : STAGES.CAMERA);
      return;
    }

    if (isRegistering) {
      try {
        await authAPI.registerFace({ faceEmbedding: serializeDescriptor(descriptor) });
        dispatch(updateUser({ hasFaceRegistered: true }));
        toast.success('✅ Face registered successfully!');
        streamRef.current?.getTracks().forEach(t => t.stop());
        navigate('/dashboard');
      } catch {
        toast.error('Failed to save face data. Please try again.');
        setStage(STAGES.REGISTER);
      }
      return;
    }

    // Verify mode
    try {
      const { data } = await authAPI.verifyFace({ faceEmbedding: serializeDescriptor(descriptor) });
      const { matched, similarity } = data;
      
      setResult({ matched, similarity });
      setStage(STAGES.RESULT);

      if (matched) {
        dispatch(setFaceVerified(true));
        toast.success(`Identity verified! ${similarity}% match`);
        streamRef.current?.getTracks().forEach(t => t.stop());
        setTimeout(() => {
          navigate(`/meeting/${returnMeetingId}`, { state: { token: returnToken } });
        }, 1500);
      } else {
        toast.error(`Face not recognized (${similarity}% match). Access denied.`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Verification failed. Please try again.');
      setStage(STAGES.CAMERA);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-6">
      <div className="w-full max-w-lg animate-slide-up">
        <div className="text-center mb-6">
          <div className="text-5xl mb-3">{isRegistering ? '📸' : '🔍'}</div>
          <h1 className="text-2xl font-black text-white mb-1">
            {isRegistering ? 'Register Your Face' : 'Face Verification'}
          </h1>
          <p className="text-slate-400 text-sm">
            {isRegistering
              ? 'Capture your face to enable biometric meeting access'
              : 'Verify your identity before entering the secure meeting room'}
          </p>
        </div>

        <div className="card overflow-hidden mb-5 relative" style={{ minHeight: 320 }}>
          {stage === STAGES.LOADING && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface-50">
              <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mb-3" />
              <p className="text-slate-400 text-sm">Loading face recognition models…</p>
            </div>
          )}
          <video ref={videoRef} autoPlay playsInline muted
            className="w-full object-cover rounded-xl" style={{ maxHeight: 380 }} />

          {/* Face oval guide */}
          {[STAGES.CAMERA, STAGES.REGISTER, STAGES.SCANNING].includes(stage) && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className={`w-44 h-56 rounded-[50%] border-4 transition-all duration-500
                ${stage === STAGES.SCANNING
                  ? 'border-brand-400 shadow-glow-brand animate-pulse'
                  : 'border-white/40'}`} />
            </div>
          )}

          {/* Scanning overlay */}
          {stage === STAGES.SCANNING && (
            <div className="absolute top-3 inset-x-0 flex justify-center">
              <div className="flex items-center gap-2 bg-black/70 text-white text-sm px-4 py-2 rounded-full">
                <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Scanning…
              </div>
            </div>
          )}

          {/* Result overlay */}
          {stage === STAGES.RESULT && result && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60 rounded-xl">
              <div className="text-center animate-fade-in">
                <div className="text-7xl mb-3">{result.matched ? '✅' : '❌'}</div>
                <div className={`text-2xl font-black ${result.matched ? 'text-success' : 'text-danger'}`}>
                  {result.matched ? 'Identity Verified' : 'Access Denied'}
                </div>
                <div className="text-white text-sm mt-2">{result.similarity}% similarity</div>
              </div>
            </div>
          )}
        </div>

        {/* Tip */}
        <div className="flex items-center gap-2 text-xs text-slate-500 mb-5 px-1">
          <span>💡</span>
          <span>Face the camera directly, ensure good lighting, remove glasses if possible.</span>
        </div>

        <div className="space-y-3">
          {[STAGES.CAMERA, STAGES.REGISTER].includes(stage) && (
            <button onClick={scan} className="btn-primary w-full py-3 text-base">
              {isRegistering ? '📸 Capture & Register Face' : '🔍 Verify My Identity'}
            </button>
          )}
          {stage === STAGES.RESULT && !result?.matched && (
            <button onClick={() => { setResult(null); setStage(STAGES.CAMERA); }}
              className="btn-secondary w-full py-3">
              🔄 Try Again
            </button>
          )}
          <button onClick={() => navigate(-1)} className="btn-ghost w-full py-2 text-slate-400 text-sm">
            Cancel
          </button>
        </div>

        <p className="text-center text-xs text-slate-600 mt-4">
          🔒 Face embeddings are AES-256 encrypted and never shared with third parties.
        </p>
      </div>
    </div>
  );
}
