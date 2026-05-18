import React from 'react';
import VideoTile from './VideoTile.jsx';

export default function VideoGrid({ localStream, remoteStreams, participants, user, isAudioMuted, isVideoOff }) {
  const totalTiles = 1 + participants.length;

  return (
    <div className="flex-1 bg-surface relative overflow-hidden flex items-center justify-center p-2">
      <div className="w-full h-full meeting-grid" data-count={totalTiles}>
        {/* Local user tile */}
        <VideoTile
          stream={localStream}
          isLocal={true}
          user={user}
          isMuted={isAudioMuted}
          isVideoOff={isVideoOff}
        />

        {/* Remote participants tiles */}
        {participants.map((p) => (
          <VideoTile
            key={p.socketId}
            stream={remoteStreams.get(p.socketId)}
            isLocal={false}
            user={p}
            isMuted={p.isMuted} // If you track this via signaling
            isVideoOff={p.isVideoOff} // If you track this via signaling
          />
        ))}
      </div>
    </div>
  );
}
