import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import { logout } from '../store/authSlice.js';
import { adminAPI } from '../utils/api.js';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts';

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444'];
const SEVERITY_COLORS = {
  low: 'badge-info', medium: 'badge-warning', high: 'badge-danger', critical: 'badge-danger',
};

const Stat = ({ icon, label, value, sub, color }) => (
  <div className="card p-5">
    <div className="flex items-center gap-3 mb-1">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl ${color}`}>{icon}</div>
      <div className="text-2xl font-black text-white">{value}</div>
    </div>
    <div className="text-sm font-medium text-slate-300">{label}</div>
    {sub && <div className="text-xs text-slate-500 mt-0.5">{sub}</div>}
  </div>
);

const TABS = ['Overview', 'Users', 'Fraud Logs', 'Attendance'];

export default function AdminDashboard() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [tab, setTab] = useState('Overview');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [fraudLogs, setFraudLogs] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => { loadData(); }, [tab]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (tab === 'Overview') {
        const { data } = await adminAPI.getStats();
        setStats(data.stats);
      } else if (tab === 'Users') {
        const { data } = await adminAPI.getUsers({ search, limit: 50 });
        setUsers(data.users || []);
      } else if (tab === 'Fraud Logs') {
        const { data } = await adminAPI.getFraudLogs({ limit: 50 });
        setFraudLogs(data.logs || []);
      } else if (tab === 'Attendance') {
        const { data } = await adminAPI.getAttendance({ limit: 50 });
        setAttendance(data.attendance || []);
      }
    } catch { toast.error('Failed to load data.'); }
    finally { setLoading(false); }
  };

  const blockUser = async (userId, block) => {
    try {
      await adminAPI.blockUser(userId, { block, reason: block ? 'Blocked by admin' : null });
      toast.success(`User ${block ? 'blocked' : 'unblocked'}.`);
      setUsers(users.map(u => u._id === userId ? { ...u, isBlocked: block } : u));
    } catch { toast.error('Failed to update user.'); }
  };

  const resolveLog = async (logId) => {
    try {
      await adminAPI.resolveFraudLog(logId, { actionTaken: 'Reviewed by admin' });
      toast.success('Fraud log resolved.');
      setFraudLogs(fraudLogs.map(l => l._id === logId ? { ...l, isResolved: true } : l));
    } catch { toast.error('Failed to resolve log.'); }
  };

  const pieData = stats ? [
    { name: 'Students', value: stats.activeStudents },
    { name: 'Meetings', value: stats.totalMeetings },
    { name: 'Fraud Alerts', value: stats.unresolvedFraud },
    { name: 'Courses', value: stats.totalCourses },
  ] : [];

  return (
    <div className="min-h-screen bg-surface">
      {/* Top bar */}
      <nav className="sticky top-0 z-40 bg-surface/90 backdrop-blur-md border-b border-surface-100 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-brand flex items-center justify-center font-black text-white">S</div>
            <div>
              <span className="text-xl font-black text-white">SecureMeet</span>
              <span className="ml-2 badge badge-danger text-xs">Admin</span>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => navigate('/dashboard')} className="btn-secondary text-sm px-4 py-2">Dashboard</button>
            <button onClick={() => { dispatch(logout()); navigate('/login'); }} className="btn-ghost text-sm">Sign out</button>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-black text-white">Admin Dashboard</h1>
          <p className="text-slate-400 mt-1">Monitor security, users, and platform analytics</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-8 bg-surface-50 p-1 rounded-xl border border-surface-100 w-fit">
          {TABS.map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all
                ${tab === t ? 'bg-gradient-brand text-white shadow' : 'text-slate-400 hover:text-white'}`}>
              {t}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {/* ── Overview ─────────────────────────────────────────────────── */}
            {tab === 'Overview' && stats && (
              <div className="space-y-6 animate-fade-in">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <Stat icon="👥" label="Total Users" value={stats.totalUsers} color="bg-brand-500/15 text-brand-400" />
                  <Stat icon="📚" label="Active Courses" value={stats.totalCourses} color="bg-info/15 text-info" />
                  <Stat icon="🟢" label="Live Meetings" value={stats.activeMeetings} color="bg-success/15 text-success" />
                  <Stat icon="🚨" label="Fraud Alerts" value={stats.unresolvedFraud} sub="Unresolved" color="bg-danger/15 text-danger" />
                  <Stat icon="🎓" label="Students" value={stats.activeStudents} color="bg-brand-500/15 text-brand-400" />
                  <Stat icon="📹" label="Total Meetings" value={stats.totalMeetings} color="bg-warning/15 text-warning" />
                  <Stat icon="💰" label="Total Revenue" value={`$${stats.totalRevenue?.toLocaleString()}`} color="bg-success/15 text-success" />
                  <Stat icon="🛡️" label="Security" value="Active" color="bg-brand-500/15 text-brand-400" />
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="card p-5">
                    <h3 className="font-bold text-white mb-4">Platform Distribution</h3>
                    <ResponsiveContainer width="100%" height={220}>
                      <PieChart>
                        <Pie data={pieData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label>
                          {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                        </Pie>
                        <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8 }} />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="card p-5">
                    <h3 className="font-bold text-white mb-4">Quick Actions</h3>
                    <div className="space-y-3">
                      {[
                        { label: 'View All Fraud Logs', action: () => setTab('Fraud Logs'), icon: '🚨' },
                        { label: 'Manage Users', action: () => setTab('Users'), icon: '👥' },
                        { label: 'Attendance Reports', action: () => setTab('Attendance'), icon: '📊' },
                      ].map(a => (
                        <button key={a.label} onClick={a.action}
                          className="w-full flex items-center gap-3 p-3 rounded-xl bg-surface hover:bg-surface-100 border border-surface-100 hover:border-brand-500/50 transition-all text-left">
                          <span className="text-xl">{a.icon}</span>
                          <span className="text-sm text-slate-300">{a.label}</span>
                          <span className="ml-auto text-slate-500">→</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── Users ──────────────────────────────────────────────────── */}
            {tab === 'Users' && (
              <div className="animate-fade-in">
                <div className="flex items-center gap-3 mb-4">
                  <input value={search} onChange={e => setSearch(e.target.value)}
                    placeholder="Search by name or email…" className="input max-w-xs" />
                  <button onClick={loadData} className="btn-primary px-4 py-2 text-sm">Search</button>
                </div>
                <div className="table-wrapper">
                  <table className="table">
                    <thead><tr>
                      <th>User</th><th>Role</th><th>Status</th><th>Verified</th><th>Face</th><th>Actions</th>
                    </tr></thead>
                    <tbody>
                      {users.map(u => (
                        <tr key={u._id}>
                          <td>
                            <div className="font-medium text-white">{u.name}</div>
                            <div className="text-xs text-slate-500">{u.email}</div>
                          </td>
                          <td><span className={`badge ${u.role === 'admin' ? 'badge-danger' : u.role === 'instructor' ? 'badge-warning' : 'badge-brand'}`}>{u.role}</span></td>
                          <td><span className={`badge ${u.isBlocked ? 'badge-danger' : u.isSuspicious ? 'badge-warning' : 'badge-success'}`}>
                            {u.isBlocked ? 'Blocked' : u.isSuspicious ? 'Suspicious' : 'Active'}
                          </span></td>
                          <td><span className={`badge ${u.isVerified ? 'badge-success' : 'badge-warning'}`}>{u.isVerified ? '✓' : 'Pending'}</span></td>
                          <td><span className={`badge ${u.hasFaceRegistered ? 'badge-success' : 'badge-info'}`}>{u.hasFaceRegistered ? '✓' : 'No'}</span></td>
                          <td>
                            <button onClick={() => blockUser(u._id, !u.isBlocked)}
                              className={`btn text-xs px-3 py-1 ${u.isBlocked ? 'btn-secondary' : 'btn-danger'}`}>
                              {u.isBlocked ? 'Unblock' : 'Block'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {users.length === 0 && <div className="p-8 text-center text-slate-400">No users found.</div>}
                </div>
              </div>
            )}

            {/* ── Fraud Logs ──────────────────────────────────────────────── */}
            {tab === 'Fraud Logs' && (
              <div className="animate-fade-in">
                <div className="table-wrapper">
                  <table className="table">
                    <thead><tr><th>User</th><th>Type</th><th>Severity</th><th>IP</th><th>Description</th><th>Status</th><th>Action</th></tr></thead>
                    <tbody>
                      {fraudLogs.map(log => (
                        <tr key={log._id}>
                          <td>
                            <div className="text-white text-xs">{log.userId?.name}</div>
                            <div className="text-slate-500 text-xs">{log.userId?.email}</div>
                          </td>
                          <td><span className="text-xs font-mono text-slate-300">{log.type?.replace(/_/g, ' ')}</span></td>
                          <td><span className={`badge ${SEVERITY_COLORS[log.severity] || 'badge-info'}`}>{log.severity}</span></td>
                          <td><span className="text-xs font-mono text-slate-400">{log.ipAddress}</span></td>
                          <td><span className="text-xs text-slate-400 max-w-xs truncate block">{log.description}</span></td>
                          <td><span className={`badge ${log.isResolved ? 'badge-success' : 'badge-danger'}`}>{log.isResolved ? 'Resolved' : 'Open'}</span></td>
                          <td>
                            {!log.isResolved && (
                              <button onClick={() => resolveLog(log._id)} className="btn-secondary text-xs px-3 py-1">Resolve</button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {fraudLogs.length === 0 && <div className="p-8 text-center text-slate-400">No fraud logs.</div>}
                </div>
              </div>
            )}

            {/* ── Attendance ──────────────────────────────────────────────── */}
            {tab === 'Attendance' && (
              <div className="animate-fade-in">
                <div className="table-wrapper">
                  <table className="table">
                    <thead><tr><th>Student</th><th>Course</th><th>Meeting</th><th>Duration</th><th>Face</th><th>Status</th></tr></thead>
                    <tbody>
                      {attendance.map(a => (
                        <tr key={a._id}>
                          <td>
                            <div className="text-white text-sm">{a.userId?.name}</div>
                            <div className="text-xs text-slate-500">{a.userId?.email}</div>
                          </td>
                          <td><span className="text-xs text-slate-300">{a.courseId?.title || 'N/A'}</span></td>
                          <td><span className="text-xs font-mono text-slate-400">{a.meetingId?.substring(0, 8)}…</span></td>
                          <td><span className="text-xs text-slate-300">{a.durationMinutes}m</span></td>
                          <td><span className={`badge ${a.faceVerified ? 'badge-success' : 'badge-warning'}`}>{a.faceVerified ? '✓' : 'No'}</span></td>
                          <td><span className={`badge ${a.status === 'present' ? 'badge-success' : a.status === 'partial' ? 'badge-warning' : 'badge-danger'}`}>{a.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {attendance.length === 0 && <div className="p-8 text-center text-slate-400">No attendance records.</div>}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
