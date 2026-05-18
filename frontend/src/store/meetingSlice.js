import { createSlice } from '@reduxjs/toolkit';

const meetingSlice = createSlice({
  name: 'meeting',
  initialState: {
    currentMeeting: null,
    participants: [],
    messages: [],
    isAudioMuted: false,
    isVideoOff: false,
    isScreenSharing: false,
    isChatOpen: false,
    isParticipantsOpen: false,
    connectionStatus: 'idle', // idle | connecting | connected | failed
    localStream: null,
    faceVerified: false,
  },
  reducers: {
    setMeeting: (state, action) => { state.currentMeeting = action.payload; },
    clearMeeting: (state) => {
      state.currentMeeting = null;
      state.participants = [];
      state.messages = [];
      state.isScreenSharing = false;
      state.connectionStatus = 'idle';
      state.faceVerified = false;
    },
    addParticipant: (state, action) => {
      const exists = state.participants.find(p => p.socketId === action.payload.socketId);
      if (!exists) state.participants.push(action.payload);
    },
    removeParticipant: (state, action) => {
      state.participants = state.participants.filter(p => p.socketId !== action.payload);
    },
    setParticipants: (state, action) => { state.participants = action.payload; },
    updateParticipant: (state, action) => {
      const idx = state.participants.findIndex(p => p.socketId === action.payload.socketId);
      if (idx !== -1) state.participants[idx] = { ...state.participants[idx], ...action.payload };
    },
    addMessage: (state, action) => { state.messages.push(action.payload); },
    toggleAudio: (state) => { state.isAudioMuted = !state.isAudioMuted; },
    toggleVideo: (state) => { state.isVideoOff = !state.isVideoOff; },
    setScreenSharing: (state, action) => { state.isScreenSharing = action.payload; },
    toggleChat: (state) => { state.isChatOpen = !state.isChatOpen; },
    toggleParticipants: (state) => { state.isParticipantsOpen = !state.isParticipantsOpen; },
    setConnectionStatus: (state, action) => { state.connectionStatus = action.payload; },
    setFaceVerified: (state, action) => { state.faceVerified = action.payload; },
  },
});

export const {
  setMeeting, clearMeeting, addParticipant, removeParticipant,
  setParticipants, updateParticipant, addMessage, toggleAudio,
  toggleVideo, setScreenSharing, toggleChat, toggleParticipants,
  setConnectionStatus, setFaceVerified,
} = meetingSlice.actions;

export const selectMeeting = (state) => state.meeting;
export default meetingSlice.reducer;
