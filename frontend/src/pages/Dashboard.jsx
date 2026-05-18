import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import { selectUser } from '../store/authSlice.js';
import { logout } from '../store/authSlice.js';
import { courseAPI, enrollmentAPI, authAPI } from '../utils/api.js';
import { ROLES } from '../utils/constants.js';

const StatCard = ({ icon, label, value, color }) => (
  <div className="stat-card">
    <div className={`stat-icon ${color}`}>{icon}</div>
    <div>
      <div className="text-2xl font-black text-white">{value}</div>
      <div className="text-sm text-slate-400">{label}</div>
    </div>
  </div>
);

export default function Dashboard() {
  const user = useSelector(selectUser);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [courses, setCourses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [cRes, eRes] = await Promise.all([
          courseAPI.getAll({ limit: 12 }),
          user.role === ROLES.STUDENT ? enrollmentAPI.getMine() : Promise.resolve({ data: { enrollments: [] } }),
        ]);
        setCourses(cRes.data.courses || []);
        setEnrollments(eRes.data.enrollments || []);
      } catch { toast.error('Failed to load dashboard.'); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  const handleLogout = async () => {
    try { await authAPI.logout(); } catch {}
    dispatch(logout());
    navigate('/login');
  };

  const enrolledIds = enrollments.map(e => e.courseId?._id);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      {/* Navbar */}
      <nav className="sticky top-0 z-40 bg-surface/80 backdrop-blur-md border-b border-surface-100 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-brand flex items-center justify-center font-black text-white">S</div>
            <span className="text-xl font-black text-white">SecureMeet</span>
          </div>
          <div className="flex items-center gap-3">
            {!user.hasFaceRegistered && (
              <Link to="/face-verify" className="badge badge-warning cursor-pointer hover:opacity-80 transition-opacity">
                ⚠ Register Face
              </Link>
            )}
            {user.role === ROLES.ADMIN && (
              <Link to="/admin" className="badge badge-brand cursor-pointer">Admin Panel</Link>
            )}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-50 border border-surface-100">
              <div className="w-7 h-7 rounded-full bg-gradient-brand flex items-center justify-center text-xs font-bold text-white">
                {user.name?.[0]?.toUpperCase()}
              </div>
              <span className="text-sm text-slate-300 hidden sm:block">{user.name}</span>
              <span className={`badge ${user.role === ROLES.ADMIN ? 'badge-danger' : user.role === ROLES.INSTRUCTOR ? 'badge-warning' : 'badge-brand'} text-xs`}>
                {user.role}
              </span>
            </div>
            <button onClick={handleLogout} className="btn-ghost text-slate-400">Sign out</button>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-8">
        {/* Welcome */}
        <div className="mb-8 animate-fade-in">
          <h1 className="text-3xl font-black text-white mb-1">
            Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, {user.name?.split(' ')[0]} 👋
          </h1>
          <p className="text-slate-400">
            {user.role === ROLES.STUDENT
              ? `You're enrolled in ${enrollments.length} course${enrollments.length !== 1 ? 's' : ''}`
              : 'Manage your courses and meetings'}
          </p>
        </div>

        {/* Stats */}
        {user.role === ROLES.STUDENT && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            <StatCard icon="📚" label="Enrolled Courses" value={enrollments.length} color="bg-brand-500/15 text-brand-400" />
            <StatCard icon="✅" label="Face Verified" value={user.hasFaceRegistered ? 'Yes' : 'No'} color="bg-success/15 text-success" />
            <StatCard icon="🛡️" label="Security Status" value="Active" color="bg-info/15 text-info" />
          </div>
        )}

        {/* My Enrollments */}
        {user.role === ROLES.STUDENT && enrollments.length > 0 && (
          <section className="mb-10">
            <h2 className="text-xl font-bold text-white mb-4">My Courses</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {enrollments.map(({ courseId: course }) => course && (
                <Link key={course._id} to={`/courses/${course._id}`}
                  className="card p-5 hover:border-brand-500/50 transition-all hover:shadow-glow-sm group">
                  <div className="w-10 h-10 rounded-xl bg-gradient-brand flex items-center justify-center text-lg mb-3">📘</div>
                  <h3 className="font-bold text-white group-hover:text-brand-300 transition-colors mb-1">{course.title}</h3>
                  <p className="text-sm text-slate-400 line-clamp-2 mb-3">{course.description}</p>
                  <div className="flex items-center justify-between">
                    <span className="badge badge-success">Enrolled</span>
                    <span className="text-xs text-slate-500">{course.instructorId?.name}</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* All Courses */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-white">
              {user.role === ROLES.INSTRUCTOR ? 'My Courses' : 'Available Courses'}
            </h2>
            {user.role === ROLES.INSTRUCTOR && (
              <button className="btn-primary text-sm px-4 py-2">+ New Course</button>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="card p-5 animate-pulse">
                  <div className="w-10 h-10 rounded-xl bg-surface-100 mb-3" />
                  <div className="h-4 bg-surface-100 rounded mb-2 w-3/4" />
                  <div className="h-3 bg-surface-100 rounded w-full mb-1" />
                  <div className="h-3 bg-surface-100 rounded w-2/3" />
                </div>
              ))}
            </div>
          ) : courses.length === 0 ? (
            <div className="card p-12 text-center">
              <div className="text-5xl mb-3">📭</div>
              <p className="text-slate-400">No courses available yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {courses.map((course) => {
                const isEnrolled = enrolledIds.includes(course._id);
                return (
                  <Link key={course._id} to={`/courses/${course._id}`}
                    className="card p-5 hover:border-brand-500/50 transition-all hover:shadow-glow-sm group">
                    <div className="flex items-start justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-brand flex items-center justify-center text-lg">📘</div>
                      {isEnrolled && <span className="badge badge-success">Enrolled</span>}
                    </div>
                    <h3 className="font-bold text-white group-hover:text-brand-300 transition-colors mb-1 line-clamp-1">{course.title}</h3>
                    <p className="text-sm text-slate-400 line-clamp-2 mb-4">{course.description}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-brand-400 font-bold">${course.price}</span>
                      <span className={`badge ${course.level === 'beginner' ? 'badge-success' : course.level === 'intermediate' ? 'badge-warning' : 'badge-danger'}`}>
                        {course.level}
                      </span>
                    </div>
                    <div className="mt-2 text-xs text-slate-500">By {course.instructorId?.name}</div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
