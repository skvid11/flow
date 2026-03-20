import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import './NotificationsPage.css';

const typeLabel = {
  like: '❤️ понравился ваш пост',
  comment: '💬 прокомментировал ваш пост',
  friend_request: '👤 отправил вам заявку в друзья',
  friend_accepted: '✅ принял вашу заявку в друзья',
};

const formatDate = (d) => {
  const diff = Math.floor((Date.now() - new Date(d)) / 1000);
  if (diff < 60) return 'только что';
  if (diff < 3600) return `${Math.floor(diff / 60)} мин. назад`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} ч. назад`;
  return new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/users/notifications')
      .then(res => setNotifications(res.data.notifications))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="notifications-page">
      <h1 className="page-title">Уведомления</h1>

      {loading ? (
        <div className="notif-loading">
          {[1,2,3,4].map(i => <div key={i} className="notif-skeleton" />)}
        </div>
      ) : notifications.length === 0 ? (
        <div className="notif-empty">
          <span className="notif-empty-icon">🔔</span>
          <p>Уведомлений пока нет</p>
        </div>
      ) : (
        <div className="notif-list card">
          {notifications.map((n, i) => (
            <div key={n._id || i} className={`notif-item ${n.isRead ? '' : 'unread'}`}>
              <Link to={`/profile/${n.sender?.username}`} className="notif-avatar-link">
                {n.sender?.avatar
                  ? <img src={n.sender.avatar} alt="" className="avatar" style={{ width: 42, height: 42 }} />
                  : <div className="avatar-placeholder" style={{ width: 42, height: 42, fontSize: 16 }}>{n.sender?.displayName?.[0]}</div>
                }
              </Link>
              <div className="notif-content">
                <span className="notif-text">
                  <Link to={`/profile/${n.sender?.username}`} className="notif-sender">{n.sender?.displayName}</Link>
                  {' '}{typeLabel[n.type] || n.type}
                </span>
                {n.post?.text && (
                  <span className="notif-post-preview">«{n.post.text.slice(0, 60)}{n.post.text.length > 60 ? '...' : ''}»</span>
                )}
                <span className="notif-time">{formatDate(n.createdAt)}</span>
              </div>
              {!n.isRead && <span className="notif-dot" />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
