import React, { useState, useRef, useEffect } from 'react';

export default function ChatSidebar({ messages, onSend, onClose, user }) {
  const [text, setText] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSend(text.trim());
    setText('');
  };

  return (
    <div className="w-80 bg-surface-50 border-l border-surface-100 flex flex-col shrink-0">
      <div className="p-4 border-b border-surface-100 flex items-center justify-between">
        <h3 className="font-bold text-white">In-call messages</h3>
        <button onClick={onClose} className="text-slate-400 hover:text-white">✕</button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="text-center text-slate-500 text-sm mt-10">
            Messages can only be seen by people in the call and are deleted when the call ends.
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = msg.user.email === user.email;
            return (
              <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                <div className="text-xs text-slate-400 mb-1">
                  {isMe ? 'You' : msg.user.name} • {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
                <div className={`px-4 py-2 rounded-2xl max-w-[85%] text-sm ${
                  isMe ? 'bg-brand-500 text-white rounded-br-sm' : 'bg-surface-100 text-slate-200 rounded-bl-sm'
                }`}>
                  {msg.message}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <div className="p-4 border-t border-surface-100">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Send a message..."
            className="input py-2 text-sm flex-1 bg-surface"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            className="btn-icon bg-brand-500 text-white hover:bg-brand-600 disabled:opacity-50 disabled:bg-surface-100"
          >
            ➤
          </button>
        </form>
      </div>
    </div>
  );
}
