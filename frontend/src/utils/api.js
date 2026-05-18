import axios from 'axios';
import { store } from '../store/index.js';
import { setToken, logout } from '../store/authSlice.js';
import toast from 'react-hot-toast';

const BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  timeout: 15000,
});

// Attach access token to every request
api.interceptors.request.use((config) => {
  const token = store.getState().auth.accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-refresh on 401
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((p) => error ? p.reject(error) : p.resolve(token));
  failedQueue = [];
};

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;

    if (error.response?.status === 401 && !original._retry) {
      if (error.response.data?.code === 'TOKEN_EXPIRED') {
        if (isRefreshing) {
          return new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          }).then((token) => {
            original.headers.Authorization = `Bearer ${token}`;
            return api(original);
          });
        }

        original._retry = true;
        isRefreshing = true;

        try {
          const { data } = await axios.post(`${BASE_URL}/auth/refresh-token`, {}, { withCredentials: true });
          store.dispatch(setToken(data.accessToken));
          processQueue(null, data.accessToken);
          original.headers.Authorization = `Bearer ${data.accessToken}`;
          return api(original);
        } catch (err) {
          processQueue(err, null);
          store.dispatch(logout());
          toast.error('Session expired. Please login again.');
          window.location.href = '/login';
          return Promise.reject(err);
        } finally {
          isRefreshing = false;
        }
      }
    }

    return Promise.reject(error);
  }
);

export default api;

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  verifyOTP: (data) => api.post('/auth/verify-otp', data),
  resendOTP: (data) => api.post('/auth/resend-otp', data),
  logout: () => api.post('/auth/logout'),
  getProfile: () => api.get('/auth/profile'),
  registerFace: (data) => api.post('/auth/register-face', data),
  verifyFace: (data) => api.post('/auth/verify-face', data),
};

// ── Courses ───────────────────────────────────────────────────────────────────
export const courseAPI = {
  getAll: (params) => api.get('/courses', { params }),
  getOne: (id) => api.get(`/courses/${id}`),
  create: (data) => api.post('/courses', data),
  update: (id, data) => api.put(`/courses/${id}`, data),
  delete: (id) => api.delete(`/courses/${id}`),
};

// ── Enrollments ───────────────────────────────────────────────────────────────
export const enrollmentAPI = {
  enroll: (data) => api.post('/enrollments', data),
  getMine: () => api.get('/enrollments/mine'),
  check: (courseId) => api.get(`/enrollments/check/${courseId}`),
  getAll: (params) => api.get('/enrollments/all', { params }),
};

// ── Meetings ──────────────────────────────────────────────────────────────────
export const meetingAPI = {
  create: (data) => api.post('/meetings', data),
  getForCourse: (courseId) => api.get(`/meetings/course/${courseId}`),
  getJoinToken: (meetingId) => api.get(`/meetings/${meetingId}/join-token`),
  validateToken: (token) => api.post('/meetings/validate-token', { token }),
  end: (meetingId) => api.patch(`/meetings/${meetingId}/end`),
  getAll: (params) => api.get('/meetings/all', { params }),
};

// ── Admin ─────────────────────────────────────────────────────────────────────
export const adminAPI = {
  getStats: () => api.get('/admin/stats'),
  getUsers: (params) => api.get('/admin/users', { params }),
  blockUser: (userId, data) => api.patch(`/admin/users/${userId}/block`, data),
  getFraudLogs: (params) => api.get('/admin/fraud-logs', { params }),
  resolveFraudLog: (logId, data) => api.patch(`/admin/fraud-logs/${logId}/resolve`, data),
  getAttendance: (params) => api.get('/admin/attendance', { params }),
};
