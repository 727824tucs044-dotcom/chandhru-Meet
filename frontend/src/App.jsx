import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { selectIsAuthenticated, selectUser } from './store/authSlice.js';

// Lazy-loaded pages
const Login         = lazy(() => import('./pages/Login.jsx'));
const Register      = lazy(() => import('./pages/Register.jsx'));
const VerifyOTP     = lazy(() => import('./pages/VerifyOTP.jsx'));
const Dashboard     = lazy(() => import('./pages/Dashboard.jsx'));
const CoursePage    = lazy(() => import('./pages/CoursePage.jsx'));
const FaceVerify    = lazy(() => import('./pages/FaceVerify.jsx'));
const MeetingRoom   = lazy(() => import('./pages/MeetingRoom.jsx'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard.jsx'));
const JoinGate      = lazy(() => import('./pages/JoinGate.jsx'));

const Spinner = () => (
  <div className="min-h-screen flex items-center justify-center bg-surface">
    <div className="flex flex-col items-center gap-4">
      <div className="w-12 h-12 rounded-full border-4 border-brand-500 border-t-transparent animate-spin" />
      <p className="text-slate-400 text-sm animate-pulse">Loading SecureMeet…</p>
    </div>
  </div>
);

// Protected route wrapper
const ProtectedRoute = ({ children, roles }) => {
  const isAuth = useSelector(selectIsAuthenticated);
  const user = useSelector(selectUser);
  if (!isAuth) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user?.role)) return <Navigate to="/dashboard" replace />;
  return children;
};

// Public-only route (redirect to dashboard if logged in)
const GuestRoute = ({ children }) => {
  const isAuth = useSelector(selectIsAuthenticated);
  return isAuth ? <Navigate to="/dashboard" replace /> : children;
};

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<Spinner />}>
        <Routes>
          {/* Public */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/login"       element={<GuestRoute><Login /></GuestRoute>} />
          <Route path="/register"    element={<GuestRoute><Register /></GuestRoute>} />
          <Route path="/verify-otp"  element={<VerifyOTP />} />
          <Route path="/join"        element={<JoinGate />} />

          {/* Student / Instructor */}
          <Route path="/dashboard"   element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/courses/:id" element={<ProtectedRoute><CoursePage /></ProtectedRoute>} />
          <Route path="/face-verify" element={<ProtectedRoute><FaceVerify /></ProtectedRoute>} />
          <Route path="/meeting/:meetingId" element={<ProtectedRoute><MeetingRoom /></ProtectedRoute>} />

          {/* Admin */}
          <Route path="/admin" element={
            <ProtectedRoute roles={['admin']}>
              <AdminDashboard />
            </ProtectedRoute>
          } />

          {/* 404 */}
          <Route path="*" element={
            <div className="min-h-screen flex items-center justify-center">
              <div className="text-center">
                <div className="text-8xl font-black text-brand-500 mb-4">404</div>
                <h1 className="text-2xl font-bold mb-2">Page Not Found</h1>
                <p className="text-slate-400 mb-6">The page you're looking for doesn't exist.</p>
                <a href="/dashboard" className="btn-primary">Go to Dashboard</a>
              </div>
            </div>
          } />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
