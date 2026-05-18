import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { courseAPI, enrollmentAPI, meetingAPI } from '../utils/api.js';
import { selectUser } from '../store/authSlice.js';
import { ROLES } from '../utils/constants.js';

export default function CoursePage() {
  const { id } = useParams();
  const user = useSelector(selectUser);
  const navigate = useNavigate();

  const [course, setCourse] = useState(null);
  const [meetings, setMeetings] = useState([]);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [joiningId, setJoiningId] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await courseAPI.getOne(id);
        setCourse(data.course);
        setIsEnrolled(data.isEnrolled);
        if (data.isEnrolled || user.role !== ROLES.STUDENT) {
          const mRes = await meetingAPI.getForCourse(id);
          setMeetings(mRes.data.meetings || []);
        }
      } catch { toast.error('Course not found.'); navigate('/dashboard'); }
      finally { setLoading(false); }
    };
    load();
  }, [id]);

  const enroll = async () => {
    setEnrolling(true);
    try {
      await enrollmentAPI.enroll({ courseId: id, amountPaid: course.price });
      setIsEnrolled(true);
      toast.success('🎉 Successfully enrolled!');
      const mRes = await meetingAPI.getForCourse(id);
      setMeetings(mRes.data.meetings || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Enrollment failed.');
    } finally { setEnrolling(false); }
  };

  const joinMeeting = async (meetingId) => {
    if (!user.hasFaceRegistered) {
      toast.error('Please register your face first for security verification.');
      navigate('/face-verify');
      return;
    }
    setJoiningId(meetingId);
    try {
      const { data } = await meetingAPI.getJoinToken(meetingId);
      navigate(`/face-verify`, { state: { token: data.token, meetingId } });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot join meeting.');
    } finally { setJoiningId(null); }
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-surface">
      <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (!course) return null;

  return (
    <div className="min-h-screen bg-surface">
      {/* Hero */}
      <div className="bg-gradient-brand px-6 py-12">
        <div className="max-w-4xl mx-auto">
          <button onClick={() => navigate('/dashboard')} className="text-indigo-200 hover:text-white mb-4 flex items-center gap-2 text-sm">
            ← Back to Dashboard
          </button>
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div className="flex-1">
              <span className="badge bg-white/20 text-white border-white/30 mb-3">{course.category}</span>
              <h1 className="text-3xl font-black text-white mb-3">{course.title}</h1>
              <p className="text-indigo-100 text-lg max-w-2xl">{course.description}</p>
              <div className="flex items-center gap-4 mt-4 text-indigo-100 text-sm">
                <span>👤 {course.instructorId?.name}</span>
                <span>📊 {course.level}</span>
                <span>🌐 {course.language}</span>
                <span>👥 {course.currentEnrollments}/{course.maxEnrollments} students</span>
              </div>
            </div>
            <div className="card p-6 min-w-[200px] text-center bg-surface/90 border-white/10">
              <div className="text-4xl font-black text-white mb-1">${course.price}</div>
              <div className="text-slate-400 text-sm mb-4">One-time payment</div>
              {isEnrolled ? (
                <span className="badge badge-success text-sm px-4 py-2">✓ Enrolled</span>
              ) : user.role === ROLES.STUDENT ? (
                <button onClick={enroll} disabled={enrolling} className="btn-primary w-full">
                  {enrolling ? 'Processing…' : 'Enroll Now'}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Meetings */}
      <div className="max-w-4xl mx-auto px-6 py-8">
        {(isEnrolled || user.role !== ROLES.STUDENT) ? (
          <>
            <h2 className="text-2xl font-bold text-white mb-6">Scheduled Meetings</h2>
            {meetings.length === 0 ? (
              <div className="card p-10 text-center">
                <div className="text-4xl mb-3">📅</div>
                <p className="text-slate-400">No meetings scheduled yet.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {meetings.map((m) => {
                  const scheduled = new Date(m.scheduledAt);
                  const isPast = scheduled < new Date();
                  const isActive = m.status === 'active';
                  return (
                    <div key={m._id} className="card p-5 flex items-center justify-between flex-wrap gap-4">
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-xl
                          ${isActive ? 'bg-success/15' : isPast ? 'bg-surface-100' : 'bg-brand-500/15'}`}>
                          {isActive ? '🟢' : isPast ? '⏸️' : '📅'}
                        </div>
                        <div>
                          <div className="font-bold text-white">{m.title}</div>
                          <div className="text-sm text-slate-400">
                            {scheduled.toLocaleString()} · {m.durationMinutes} min
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`badge ${isActive ? 'badge-success' : isPast ? 'badge-info' : 'badge-warning'}`}>
                          {m.status}
                        </span>
                        {(isActive || !isPast) && (
                          <button
                            onClick={() => joinMeeting(m.meetingId)}
                            disabled={joiningId === m.meetingId}
                            className="btn-primary text-sm px-4 py-2">
                            {joiningId === m.meetingId
                              ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                              : '🎥 Join Meeting'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <div className="card p-10 text-center">
            <div className="text-5xl mb-4">🔒</div>
            <h3 className="text-xl font-bold text-white mb-2">Enroll to access meetings</h3>
            <p className="text-slate-400 mb-6">Purchase this course to join live sessions and workshops.</p>
            <button onClick={enroll} disabled={enrolling} className="btn-primary px-8">
              {enrolling ? 'Processing…' : `Enroll for $${course.price}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
