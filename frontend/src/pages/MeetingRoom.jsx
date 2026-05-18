import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import { selectUser } from '../store/authSlice.js';
import {
  selectMeeting, setMeeting, clearMeeting, addParticipant,
  removeParticipant, setParticipants, addMessage, toggleAudio,
  toggleVideo, setScreenSharing, toggleChat, toggleParticipants,
} from '../store/meetingSlice.js';
import { connectSocket, disconnectSocket } from '../utils/socket.js';
import { WebRTCManager, getUserMedia, getScreenShare } from '../utils/webrtc.js';
import { meetingAPI } from '../utils/api.js';
import VideoGrid from '../components/VideoGrid.jsx';
import ChatSidebar from '../components/ChatSidebar.jsx';
import ParticipantPanel from '../components/ParticipantPanel.jsx';
import ControlBar from '../components/ControlBar.jsx';

export default function MeetingRoom() {
  const { meetingId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const user = useSelector(selectUser);
  const meeting = useSelector(selectMeeting);
  const dispatch = useDispatch();

  const socketRef = useRef(null);
  const webrtcRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamsRef = useRef(new Map());

  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState(new Map());
  const [isReady, setIsReady] = useState(false);

  // ── Initialize ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!state?.token) {
      toast.error('Invalid meeting access. Please use a valid join link.');
      navigate('/dashboard');
      return;
    }
    initMeeting();
    return () => cleanup();
  }, [meetingId]);

  const initMeeting = async () => {
    try {
      // Get camera/mic
      const stream = await getUserMedia({ video: true, audio: true });
      localStreamRef.current = stream;
      setLocalStream(stream);

      // Connect socket
      const socket = connectSocket(localStorage.getItem('sm_token'));
      socketRef.current = socket;

      // Setup WebRTC manager
      webrtcRef.current = new WebRTCManager({
        localStream: stream,
        socket,
        meetingId,
        onRemoteStream: (socketId, remoteStream) => {
          remoteStreamsRef.current.set(socketId, remoteStream);
          setRemoteStreams(new Map(remoteStreamsRef.current));
        },
        onParticipantLeft: (socketId) => {
          remoteStreamsRef.current.delete(socketId);
          setRemoteStreams(new Map(remoteStreamsRef.current));
          dispatch(removeParticipant(socketId));
        },
      });

      // Socket event listeners
      socket.on('room:participants', (participants) => {
        dispatch(setParticipants(participants));
      });

      socket.on('participant:joined', ({ socketId, user: pUser }) => {
        dispatch(addParticipant({ socketId, ...pUser }));
        toast(`${pUser.name} joined`, { icon: '👋' });
      });

      socket.on('participant:left', ({ socketId }) => {
        dispatch(removeParticipant(socketId));
      });

      socket.on('chat:message', (msg) => dispatch(addMessage(msg)));

      socket.on('meeting:ended', ({ message }) => {
        toast.error(message || 'Meeting has ended.');
        cleanup();
        navigate('/dashboard');
      });

      socket.on('kicked', ({ reason }) => {
        toast.error(reason || 'You were removed from the meeting.');
        cleanup();
        navigate('/dashboard');
      });

      socket.on('host:mute-all', () => {
        const tracks = localStreamRef.current?.getAudioTracks();
        tracks?.forEach(t => { t.enabled = false; });
        dispatch(toggleAudio());
        toast('You were muted by the host.', { icon: '🔇' });
      });

      // Join room
      socket.emit('room:join', {
        meetingId,
        user: { id: user.id, name: user.name, email: user.email, role: user.role, courseId: null },
      });

      setIsReady(true);
    } catch (err) {
      toast.error('Failed to access camera/microphone: ' + err.message);
      navigate('/dashboard');
    }
  };

  const cleanup = () => {
    webrtcRef.current?.destroy();
    localStreamRef.current?.getTracks().forEach(t => t.stop());
    disconnectSocket();
    dispatch(clearMeeting());
  };

  // ── Controls ──────────────────────────────────────────────────────────────
  const handleToggleAudio = () => {
    const tracks = localStreamRef.current?.getAudioTracks();
    tracks?.forEach(t => { t.enabled = !t.enabled; });
    dispatch(toggleAudio());
  };

  const handleToggleVideo = () => {
    const tracks = localStreamRef.current?.getVideoTracks();
    tracks?.forEach(t => { t.enabled = !t.enabled; });
    dispatch(toggleVideo());
  };

  const handleScreenShare = async () => {
    if (meeting.isScreenSharing) {
      // Stop screen share, restore camera
      const camStream = await getUserMedia({ video: true, audio: false });
      const videoTrack = camStream.getVideoTracks()[0];
      webrtcRef.current?.replaceTrack(videoTrack, 'video');
      localStreamRef.current?.getVideoTracks().forEach(t => t.stop());
      const newStream = new MediaStream([videoTrack, ...localStreamRef.current.getAudioTracks()]);
      localStreamRef.current = newStream;
      setLocalStream(newStream);
      dispatch(setScreenSharing(false));
      socketRef.current?.emit('screenshare:stop', { meetingId });
    } else {
      try {
        const screenStream = await getScreenShare();
        const screenTrack = screenStream.getVideoTracks()[0];
        webrtcRef.current?.replaceTrack(screenTrack, 'video');
        screenTrack.onended = () => handleScreenShare();
        dispatch(setScreenSharing(true));
        socketRef.current?.emit('screenshare:start', { meetingId });
      } catch { toast.error('Screen sharing cancelled.'); }
    }
  };

  const handleSendMessage = (text) => {
    socketRef.current?.emit('chat:message', { meetingId, message: text });
  };

  const handleLeave = async () => {
    cleanup();
    toast.success('You left the meeting.');
    navigate('/dashboard');
  };

  const handleEndMeeting = async () => {
    if (window.confirm('End the meeting for all participants?')) {
      socketRef.current?.emit('meeting:end', { meetingId });
      try { await meetingAPI.end(meetingId); } catch {}
      cleanup();
      navigate('/dashboard');
    }
  };

  if (!isReady) return (
    <div className="min-h-screen bg-surface flex items-center justify-center">
      <div className="text-center animate-fade-in">
        <div className="w-16 h-16 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-white font-semibold">Joining meeting…</p>
        <p className="text-slate-400 text-sm mt-1">Setting up camera and connections</p>
      </div>
    </div>
  );

  return (
    <div className="h-screen bg-[#0d1117] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 bg-surface/80 backdrop-blur-md border-b border-surface-100 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-brand flex items-center justify-center font-black text-white text-sm">S</div>
          <div>
            <div className="text-white font-semibold text-sm">{meetingId}</div>
            <div className="text-xs text-slate-400 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-success animate-pulse inline-block" />
              Live · {meeting.participants.length + 1} participant{meeting.participants.length !== 0 ? 's' : ''}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="badge badge-warning">{user.email}</span>
          <span className="text-slate-600 hidden sm:block">Watermarked session</span>
        </div>
      </div>

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Video area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <VideoGrid
            localStream={localStream}
            remoteStreams={remoteStreams}
            participants={meeting.participants}
            user={user}
            isAudioMuted={meeting.isAudioMuted}
            isVideoOff={meeting.isVideoOff}
          />
        </div>

        {/* Sidebars */}
        {meeting.isChatOpen && (
          <ChatSidebar
            messages={meeting.messages}
            onSend={handleSendMessage}
            onClose={() => dispatch(toggleChat())}
            user={user}
          />
        )}
        {meeting.isParticipantsOpen && (
          <ParticipantPanel
            participants={meeting.participants}
            user={user}
            socket={socketRef.current}
            meetingId={meetingId}
            onClose={() => dispatch(toggleParticipants())}
          />
        )}
      </div>

      {/* Control bar */}
      <ControlBar
        isAudioMuted={meeting.isAudioMuted}
        isVideoOff={meeting.isVideoOff}
        isScreenSharing={meeting.isScreenSharing}
        isChatOpen={meeting.isChatOpen}
        isParticipantsOpen={meeting.isParticipantsOpen}
        unreadMessages={0}
        userRole={user.role}
        onToggleAudio={handleToggleAudio}
        onToggleVideo={handleToggleVideo}
        onScreenShare={handleScreenShare}
        onToggleChat={() => dispatch(toggleChat())}
        onToggleParticipants={() => dispatch(toggleParticipants())}
        onLeave={handleLeave}
        onEndMeeting={handleEndMeeting}
      />
    </div>
  );
}
