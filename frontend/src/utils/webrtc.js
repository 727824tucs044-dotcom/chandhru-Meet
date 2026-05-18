import { STUN_SERVERS } from './constants.js';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    ...(import.meta.env.VITE_TURN_URL
      ? [{
          urls: import.meta.env.VITE_TURN_URL,
          username: import.meta.env.VITE_TURN_USER,
          credential: import.meta.env.VITE_TURN_PASS,
        }]
      : []),
  ],
};

/**
 * WebRTC Peer Connection Manager
 * Manages all peer connections in a meeting room
 */
export class WebRTCManager {
  constructor({ localStream, socket, meetingId, onRemoteStream, onParticipantLeft }) {
    this.localStream = localStream;
    this.socket = socket;
    this.meetingId = meetingId;
    this.onRemoteStream = onRemoteStream;
    this.onParticipantLeft = onParticipantLeft;
    this.peers = new Map(); // socketId -> RTCPeerConnection
    this._setupSocketListeners();
  }

  _setupSocketListeners() {
    // Receive offer from a peer
    this.socket.on('webrtc:offer', async ({ offer, fromSocketId, user }) => {
      const pc = this._createPeer(fromSocketId);
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.socket.emit('webrtc:answer', { targetSocketId: fromSocketId, answer });
    });

    // Receive answer
    this.socket.on('webrtc:answer', async ({ answer, fromSocketId }) => {
      const pc = this.peers.get(fromSocketId);
      if (pc) await pc.setRemoteDescription(new RTCSessionDescription(answer));
    });

    // Receive ICE candidate
    this.socket.on('webrtc:ice-candidate', async ({ candidate, fromSocketId }) => {
      const pc = this.peers.get(fromSocketId);
      if (pc && candidate) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (_) {}
      }
    });

    // Participant joined — initiate offer
    this.socket.on('participant:joined', async ({ socketId, user }) => {
      await this.initiateCall(socketId);
    });

    // Participant left
    this.socket.on('participant:left', ({ socketId }) => {
      this._closePeer(socketId);
      this.onParticipantLeft?.(socketId);
    });
  }

  _createPeer(remoteSocketId) {
    if (this.peers.has(remoteSocketId)) {
      this.peers.get(remoteSocketId).close();
    }

    const pc = new RTCPeerConnection(ICE_SERVERS);

    // Add all local tracks
    this.localStream?.getTracks().forEach((track) => {
      pc.addTrack(track, this.localStream);
    });

    // ICE candidates
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) {
        this.socket.emit('webrtc:ice-candidate', {
          targetSocketId: remoteSocketId,
          candidate,
        });
      }
    };

    // Remote stream
    pc.ontrack = ({ streams }) => {
      if (streams[0]) {
        this.onRemoteStream?.(remoteSocketId, streams[0]);
      }
    };

    pc.onconnectionstatechange = () => {
      if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) {
        this._closePeer(remoteSocketId);
        this.onParticipantLeft?.(remoteSocketId);
      }
    };

    this.peers.set(remoteSocketId, pc);
    return pc;
  }

  async initiateCall(remoteSocketId) {
    const pc = this._createPeer(remoteSocketId);
    const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
    await pc.setLocalDescription(offer);
    this.socket.emit('webrtc:offer', { targetSocketId: remoteSocketId, offer });
  }

  _closePeer(socketId) {
    const pc = this.peers.get(socketId);
    if (pc) { pc.close(); this.peers.delete(socketId); }
  }

  replaceTrack(newTrack, kind) {
    this.peers.forEach((pc) => {
      const sender = pc.getSenders().find((s) => s.track?.kind === kind);
      if (sender) sender.replaceTrack(newTrack);
    });
  }

  destroy() {
    this.peers.forEach((pc) => pc.close());
    this.peers.clear();
    this.socket.off('webrtc:offer');
    this.socket.off('webrtc:answer');
    this.socket.off('webrtc:ice-candidate');
    this.socket.off('participant:joined');
    this.socket.off('participant:left');
  }
}

/**
 * Get user media with fallback
 */
export const getUserMedia = async ({ video = true, audio = true } = {}) => {
  try {
    return await navigator.mediaDevices.getUserMedia({ video, audio });
  } catch (err) {
    console.warn('getUserMedia failed:', err.message);
    throw err;
  }
};

/**
 * Get screen share stream
 */
export const getScreenShare = async () => {
  return navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
};
