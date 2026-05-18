import React from 'react';
import { ROLES } from '../utils/constants.js';

export default function ControlBar({
  isAudioMuted, isVideoOff, isScreenSharing, isChatOpen, isParticipantsOpen,
  unreadMessages, userRole, onToggleAudio, onToggleVideo, onScreenShare,
  onToggleChat, onToggleParticipants, onLeave, onEndMeeting
}) {
  return (
    <div className="bg-surface border-t border-surface-100 px-6 py-4 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-3">
        <div className="text-sm text-slate-400 hidden md:block">
          {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>

      <div className="flex items-center justify-center gap-3">
        <button
          onClick={onToggleAudio}
          className={`btn-icon rounded-full w-12 h-12 ${isAudioMuted ? 'bg-danger/10 text-danger border-danger/30 hover:bg-danger/20' : ''}`}
        >
          {isAudioMuted ? '🔇' : '🎙️'}
        </button>
        <button
          onClick={onToggleVideo}
          className={`btn-icon rounded-full w-12 h-12 ${isVideoOff ? 'bg-danger/10 text-danger border-danger/30 hover:bg-danger/20' : ''}`}
        >
          {isVideoOff ? '🚫' : '📹'}
        </button>
        <button
          onClick={onScreenShare}
          className={`btn-icon rounded-full w-12 h-12 ${isScreenSharing ? 'bg-brand-500/10 text-brand-400 border-brand-500/30' : ''}`}
        >
          💻
        </button>
        <button
          onClick={onLeave}
          className="btn-danger rounded-full px-6 py-3 ml-2 font-bold"
        >
          Leave
        </button>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={onToggleParticipants}
          className={`btn-icon relative ${isParticipantsOpen ? 'bg-surface-200 text-white' : ''}`}
        >
          👥
        </button>
        <button
          onClick={onToggleChat}
          className={`btn-icon relative ${isChatOpen ? 'bg-surface-200 text-white' : ''}`}
        >
          💬
          {unreadMessages > 0 && !isChatOpen && (
            <span className="absolute -top-1 -right-1 w-4 h-4 bg-danger rounded-full text-[10px] text-white flex items-center justify-center font-bold">
              {unreadMessages}
            </span>
          )}
        </button>

        {userRole !== ROLES.STUDENT && (
          <button
            onClick={onEndMeeting}
            className="btn-secondary text-danger hover:bg-danger/10 hover:border-danger/30 hidden sm:flex"
          >
            End Meeting
          </button>
        )}
      </div>
    </div>
  );
}
