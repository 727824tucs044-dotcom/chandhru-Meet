import Attendance from '../models/Attendance.js';
import Meeting from '../models/Meeting.js';
import { logFraud } from '../services/fraudDetection.js';
import { FRAUD_TYPES, FRAUD_SEVERITY } from '../config/constants.js';
import logger from '../utils/logger.js';

// In-memory room state: roomId -> Map<socketId, { userId, name, email, role }>
const rooms = new Map();

export const initializeSocketServer = (io) => {
  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.id}`);

    // ── Join Room ─────────────────────────────────────────────────────────────
    socket.on('room:join', async ({ meetingId, user }) => {
      try {
        socket.join(meetingId);
        socket.data.meetingId = meetingId;
        socket.data.user = user;

        if (!rooms.has(meetingId)) rooms.set(meetingId, new Map());
        rooms.get(meetingId).set(socket.id, { ...user, socketId: socket.id });

        // Notify others in room
        socket.to(meetingId).emit('participant:joined', { socketId: socket.id, user });

        // Send current participants list to the new joiner
        const participants = Array.from(rooms.get(meetingId).values());
        socket.emit('room:participants', participants);

        // Record attendance join time
        await Attendance.findOneAndUpdate(
          { userId: user.id, meetingId },
          { userId: user.id, meetingId, courseId: user.courseId, joinedAt: new Date(), status: 'present' },
          { upsert: true, new: true }
        );

        logger.info(`User ${user.name} joined room: ${meetingId}`);
      } catch (err) {
        logger.error(`room:join error: ${err.message}`);
        socket.emit('error', { message: 'Failed to join room.' });
      }
    });

    // ── WebRTC Offer ──────────────────────────────────────────────────────────
    socket.on('webrtc:offer', ({ targetSocketId, offer }) => {
      io.to(targetSocketId).emit('webrtc:offer', {
        offer,
        fromSocketId: socket.id,
        user: socket.data.user,
      });
    });

    // ── WebRTC Answer ─────────────────────────────────────────────────────────
    socket.on('webrtc:answer', ({ targetSocketId, answer }) => {
      io.to(targetSocketId).emit('webrtc:answer', {
        answer,
        fromSocketId: socket.id,
      });
    });

    // ── ICE Candidate ─────────────────────────────────────────────────────────
    socket.on('webrtc:ice-candidate', ({ targetSocketId, candidate }) => {
      io.to(targetSocketId).emit('webrtc:ice-candidate', {
        candidate,
        fromSocketId: socket.id,
      });
    });

    // ── Chat Message ──────────────────────────────────────────────────────────
    socket.on('chat:message', async ({ meetingId, message }) => {
      const user = socket.data.user;
      const payload = {
        id: `${socket.id}_${Date.now()}`,
        user: { name: user?.name, email: user?.email, role: user?.role },
        message,
        timestamp: new Date().toISOString(),
      };

      io.to(meetingId).emit('chat:message', payload);

      // Increment chat count in attendance
      try {
        await Attendance.findOneAndUpdate(
          { userId: user?.id, meetingId },
          { $inc: { chatMessages: 1 } }
        );
      } catch (_) {}
    });

    // ── Media State Change ────────────────────────────────────────────────────
    socket.on('media:state', ({ meetingId, video, audio }) => {
      socket.to(meetingId).emit('participant:media-state', {
        socketId: socket.id,
        video,
        audio,
      });
    });

    // ── Screen Share ──────────────────────────────────────────────────────────
    socket.on('screenshare:start', ({ meetingId }) => {
      socket.to(meetingId).emit('screenshare:start', { socketId: socket.id });
    });

    socket.on('screenshare:stop', ({ meetingId }) => {
      socket.to(meetingId).emit('screenshare:stop', { socketId: socket.id });
    });

    // ── Face Verification Result (broadcast) ──────────────────────────────────
    socket.on('face:verified', ({ meetingId, verified, score }) => {
      socket.to(meetingId).emit('participant:face-verified', {
        socketId: socket.id,
        verified,
        score,
      });

      if (!verified) {
        const user = socket.data.user;
        logFraud({
          userId: user?.id,
          type: FRAUD_TYPES.FACE_MISMATCH,
          severity: FRAUD_SEVERITY.HIGH,
          ipAddress: socket.handshake.address,
          description: `Face verification failed in meeting ${meetingId}. Score: ${score}`,
          meetingId,
        }).catch(logger.error);
      }
    });

    // ── Host: Kick Participant ─────────────────────────────────────────────────
    socket.on('host:kick', ({ targetSocketId, meetingId }) => {
      io.to(targetSocketId).emit('kicked', { reason: 'You have been removed by the host.' });
      const targetSocket = io.sockets.sockets.get(targetSocketId);
      if (targetSocket) {
        targetSocket.leave(meetingId);
        cleanupParticipant(targetSocket, io);
      }
    });

    // ── Host: Mute All ────────────────────────────────────────────────────────
    socket.on('host:mute-all', ({ meetingId }) => {
      socket.to(meetingId).emit('host:mute-all');
    });

    // ── End Meeting ───────────────────────────────────────────────────────────
    socket.on('meeting:end', ({ meetingId }) => {
      io.to(meetingId).emit('meeting:ended', { message: 'The meeting has been ended by the host.' });
      Meeting.findOneAndUpdate({ meetingId }, { status: 'ended', endedAt: new Date() }).catch(logger.error);
    });

    // ── Disconnect ────────────────────────────────────────────────────────────
    socket.on('disconnect', () => {
      cleanupParticipant(socket, io);
      logger.info(`Socket disconnected: ${socket.id}`);
    });
  });
};

const cleanupParticipant = async (socket, io) => {
  const { meetingId, user } = socket.data;
  if (!meetingId) return;

  if (rooms.has(meetingId)) {
    rooms.get(meetingId).delete(socket.id);
    if (rooms.get(meetingId).size === 0) rooms.delete(meetingId);
  }

  // Notify remaining participants
  io.to(meetingId).emit('participant:left', { socketId: socket.id });

  // Update attendance leave time and duration
  if (user?.id) {
    try {
      const record = await Attendance.findOne({ userId: user.id, meetingId });
      if (record && !record.leftAt) {
        const durationMinutes = Math.round((Date.now() - record.joinedAt.getTime()) / 60000);
        await Attendance.findOneAndUpdate(
          { userId: user.id, meetingId },
          {
            leftAt: new Date(),
            durationMinutes,
            status: durationMinutes >= 30 ? 'present' : 'partial',
          }
        );
      }
    } catch (err) {
      logger.error(`Attendance update error: ${err.message}`);
    }
  }
};

export const getRoomParticipants = (meetingId) => {
  return rooms.has(meetingId) ? Array.from(rooms.get(meetingId).values()) : [];
};
