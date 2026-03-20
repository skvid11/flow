import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import './MessengerPage.css';

const SendIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>;
const AttachIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/></svg>;

const formatTime = (d) => new Date(d).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
const formatDate = (d) => new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });

export default function MessengerPage() {
  const { userId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [partner, setPartner] = useState(null);
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [typing, setTyping] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);
  const fileRef = useRef(null);
  const socketRef = useRef(null);
  const typingTimeout = useRef(null);

  // Setup socket
  useEffect(() => {
    socketRef.current = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000');
    socketRef.current.emit('user:online', user._id);

    socketRef.current.on(`message:${user._id}`, (msg) => {
      setMessages(prev => [...prev, msg]);
    });

    socketRef.current.on('typing:start', ({ senderId }) => {
      if (senderId === userId) setPartnerTyping(true);
    });
    socketRef.current.on('typing:stop', ({ senderId }) => {
      if (senderId === userId) setPartnerTyping(false);
    });

    return () => socketRef.current?.disconnect();
  }, [user._id, userId]);

  // Load conversations
  useEffect(() => {
    api.get('/messages/conversations').then(res => setConversations(res.data.conversations)).catch(() => {});
  }, [userId]);

  // Load messages for selected conversation
  useEffect(() => {
    if (!userId) return;
    api.get(`/messages/${userId}`).then(res => {
      setMessages(res.data.messages);
    }).catch(() => {});
    // Fetch partner info
    api.get(`/users/by-username/${userId}`).catch(() => {
      // userId might be the mongo id, try fetching differently
    });
  }, [userId]);

  // Fetch partner from conversation list
  useEffect(() => {
    if (!userId || conversations.length === 0) return;
    const conv = conversations.find(c => c.partner?._id === userId);
    if (conv) setPartner(conv.partner);
  }, [userId, conversations]);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleTyping = (val) => {
    setText(val);
    if (!typing) {
      setTyping(true);
      socketRef.current?.emit('typing:start', { recipientId: userId, senderId: user._id });
    }
    clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => {
      setTyping(false);
      socketRef.current?.emit('typing:stop', { recipientId: userId, senderId: user._id });
    }, 1500);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim() && files.length === 0) return;
    setSending(true);
    try {
      const data = new FormData();
      data.append('text', text);
      files.forEach(f => data.append('media', f));
      const res = await api.post(`/messages/${userId}`, data, { headers: { 'Content-Type': 'multipart/form-data' } });
      setMessages(prev => [...prev, res.data.message]);
      setText('');
      setFiles([]);
      // Update conversation list
      setConversations(prev => {
        const existing = prev.find(c => c.partner?._id === userId);
        if (existing) return prev.map(c => c.partner?._id === userId ? { ...c, lastMessage: res.data.message } : c);
        return prev;
      });
    } catch {}
    setSending(false);
  };

  const groupedMessages = messages.reduce((groups, msg) => {
    const date = formatDate(msg.createdAt);
    if (!groups[date]) groups[date] = [];
    groups[date].push(msg);
    return groups;
  }, {});

  return (
    <div className="messenger-page">
      {/* Conversations sidebar */}
      <div className={`conversations-panel ${userId ? 'hidden-mobile' : ''}`}>
        <h2 className="page-title">Сообщения</h2>
        {conversations.length === 0
          ? <div className="messenger-empty">Нет диалогов. Добавьте друзей и начните общаться!</div>
          : conversations.map(({ partner: p, lastMessage, unreadCount }) => (
            <div
              key={p?._id}
              className={`conversation-item ${p?._id === userId ? 'active' : ''}`}
              onClick={() => navigate(`/messages/${p?._id}`)}
            >
              {p?.avatar
                ? <img src={p.avatar} alt="" className="avatar" style={{ width: 44, height: 44 }} />
                : <div className="avatar-placeholder" style={{ width: 44, height: 44, fontSize: 17 }}>{p?.displayName?.[0]}</div>
              }
              <div className="conversation-info">
                <div className="conversation-name">
                  {p?.displayName}
                  {p?.isVerified && <span className="badge-verified-sm">✓</span>}
                </div>
                <div className="conversation-last">
                  {lastMessage?.blockedByScam
                    ? <span style={{ color: 'var(--danger)', fontSize: 12 }}>⚠ Заблокировано</span>
                    : lastMessage?.text || (lastMessage?.media?.length ? '📎 Медиафайл' : '')
                  }
                </div>
              </div>
              {unreadCount > 0 && <span className="conversation-badge">{unreadCount}</span>}
            </div>
          ))
        }
      </div>

      {/* Chat panel */}
      <div className={`chat-panel ${!userId ? 'hidden-mobile' : ''}`}>
        {!userId ? (
          <div className="chat-placeholder">
            <div className="chat-placeholder-icon">💬</div>
            <p>Выберите диалог, чтобы начать общение</p>
          </div>
        ) : (
          <>
            {/* Chat header */}
            <div className="chat-header">
              <button className="chat-back btn btn-ghost btn-sm" onClick={() => navigate('/messages')}>←</button>
              {partner && (
                <>
                  {partner.avatar
                    ? <img src={partner.avatar} alt="" className="avatar" style={{ width: 38, height: 38 }} />
                    : <div className="avatar-placeholder" style={{ width: 38, height: 38, fontSize: 14 }}>{partner?.displayName?.[0]}</div>
                  }
                  <div>
                    <div className="chat-partner-name">{partner?.displayName}</div>
                    <div className="chat-partner-handle">@{partner?.username}</div>
                  </div>
                </>
              )}
            </div>

            {/* Messages */}
            <div className="chat-messages">
              {Object.entries(groupedMessages).map(([date, msgs]) => (
                <div key={date}>
                  <div className="chat-date-divider">{date}</div>
                  {msgs.map((msg, i) => {
                    const isMine = msg.sender?._id === user._id || msg.sender === user._id;
                    return (
                      <div key={i} className={`message-row ${isMine ? 'mine' : 'theirs'}`}>
                        <div className={`message-bubble ${isMine ? 'mine' : 'theirs'} ${msg.blockedByScam ? 'blocked' : ''}`}>
                          {msg.blockedByScam && <div className="message-blocked-notice">⚠️ Заблокировано модерацией</div>}
                          {msg.text && <p className="message-text">{msg.text}</p>}
                          {msg.media?.map((m, j) => (
                            m.type === 'image'
                              ? <img key={j} src={m.url} alt="" className="message-image" />
                              : <a key={j} href={m.url} target="_blank" rel="noopener noreferrer" className="message-file">📎 {m.filename}</a>
                          ))}
                          <span className="message-time">{formatTime(msg.createdAt)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
              {partnerTyping && (
                <div className="message-row theirs">
                  <div className="message-bubble theirs typing-indicator">
                    <span /><span /><span />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <form className="chat-input-bar" onSubmit={handleSend}>
              {files.length > 0 && (
                <div className="chat-files">
                  {files.map((f, i) => (
                    <div key={i} className="chat-file-chip">
                      <span>{f.name}</span>
                      <button type="button" onClick={() => setFiles(prev => prev.filter((_,j) => j !== i))}>✕</button>
                    </div>
                  ))}
                </div>
              )}
              <div className="chat-input-row">
                <button type="button" className="chat-attach-btn" onClick={() => fileRef.current?.click()}>
                  <AttachIcon />
                </button>
                <input ref={fileRef} type="file" multiple hidden onChange={e => { setFiles(prev => [...prev, ...Array.from(e.target.files)].slice(0, 5)); fileRef.current.value = ''; }} />
                <input
                  type="text"
                  className="chat-input"
                  placeholder="Написать сообщение..."
                  value={text}
                  onChange={e => handleTyping(e.target.value)}
                  maxLength={5000}
                />
                <button type="submit" className="chat-send-btn btn btn-primary" disabled={sending || (!text.trim() && files.length === 0)}>
                  <SendIcon />
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
