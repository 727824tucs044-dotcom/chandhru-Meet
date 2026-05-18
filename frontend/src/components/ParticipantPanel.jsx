import React from 'react';
import { ROLES } from '../utils/constants.js';

export default function ParticipantPanel({ participants, user, socket, meetingId, onClose }) {
  const isHost = user.role !== ROLES.STUDENT;

  const handleMuteAll = () => {
    socket?.emit('host:mute-all', { meetingId });
  };

  const handleKick = (targetSocketId) => {
    if (window.confirm('Remove this participant from the meeting?')) {
      socket?.emit('host:kick', { targetSocketId, meetingId });
    }
  };

  return (
    <div className="w-80 bg-surface-50 border-l border-surface-100 flex flex-col shrink-0">
      <div className="p-4 border-b border-surface-100 flex items-center justify-between">
        <h3 className="font-bold text-white">Participants ({participants.length + 1})</h3>
        <button onClick={onClose} className="text-slate-400 hover:text-white">✕</button>
      </div>

      {isHost && (
        <div className="p-3 border-b border-surface-100">
          <button onClick={handleMuteAll} className="btn-secondary w-full text-sm py-2">
            Mute All
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-2">
        {/* Local user */}
        <div className="flex items-center justify-between p-2 hover:bg-surface-100 rounded-xl transition-colors">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-brand-500 flex items-center justify-center text-sm font-bold text-white">
              {user.name?.[0]?.toUpperCase()}
            </div>
            <div>
              <div className="text-sm font-medium text-white">{user.name} (You)</div>
              <div className="text-xs text-slate-400 capitalize">{user.role}</div>
            </div>
          </div>
        </div>

        {/* Remote participants */}
        {participants.map((p) => (
          <div key={p.socketId} className="flex items-center justify-between p-2 hover:bg-surface-100 rounded-xl transition-colors group">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-surface-200 flex items-center justify-center text-sm font-bold text-slate-300">
                {p.name?.[0]?.toUpperCase()}
              </div>
              <div>
                <div className="text-sm font-medium text-white">{p.name}</div>
                <div className="text-xs text-slate-400 capitalize">{p.role}</div>
              </div>
            </div>
            
            {isHost && p.role === ROLES.STUDENT && (
              <button
                onClick={() => handleKick(p.socketId)}
                className="text-xs text-danger opacity-0 group-hover:opacity-100 transition-opacity bg-danger/10 px-2 py-1 rounded"
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
