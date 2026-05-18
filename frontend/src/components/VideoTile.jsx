import React, { useEffect, useRef } from 'react';
import { clsx } from 'clsx';

export default function VideoTile({ stream, isLocal, user, isMuted, isVideoOff }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className={clsx('video-tile', isLocal && 'border-brand-500')}>
      {/* Watermark overlay */}
      <div className="watermark">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="watermark-text" style={{
            top: `${10 + i * 20}%`, left: `${10 + i * 15}%`
          }}>
            {user?.email} • {new Date().toISOString().split('T')[0]}
          </div>
        ))}
      </div>

      {stream && !isVideoOff ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal} // Always mute local video to prevent echo
          className={clsx('w-full h-full object-cover', isLocal && 'scale-x-[-1]')} // Mirror local video
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-surface-100">
          <div className="w-20 h-20 rounded-full bg-surface-200 flex items-center justify-center text-3xl font-bold text-slate-400">
            {user?.name?.[0]?.toUpperCase()}
          </div>
        </div>
      )}

      {/* Info overlay */}
      <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-lg flex items-center gap-2">
        <span className="text-white text-sm font-medium">
          {user?.name} {isLocal ? '(You)' : ''}
        </span>
        {isMuted && <span className="text-danger text-sm">🔇</span>}
      </div>
    </div>
  );
}
