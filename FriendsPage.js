import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import './FriendsPage.css';

const UserCard = ({ user, actions }) => (
  <div className="friend-card">
    <Link to={`/profile/${user.username}`} className="friend-card-link">
      {user.avatar
        ? <img src={user.avatar} alt="" className="avatar" style={{ width: 48, height: 48 }} />
        : <div className="avatar-placeholder" style={{ width: 48, height: 48, fontSize: 18 }}>{user.displayName?.[0]}</div>
      }
      <div className="friend-info">
        <span className="friend-name">
          {user.displayName}
          {user.isVerified && <span className="badge-verified-sm"> ✓</span>}
          {user.scamBan?.isActive && <span className="badge-scam-sm"> ⚠</span>}
        </span>
        <span className="friend-handle">@{user.username}</span>
      </div>
    </Link>
    <div className="friend-actions">{actions}</div>
  </div>
);

export default function FriendsPage() {
  const [friends, setFriends] = useState([]);
  const [received, setReceived] = useState([]);
  const [sent, setSent] = useState([]);
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/friends')
      .then(res => {
        setFriends(res.data.friends);
        setReceived(res.data.requests.received);
        setSent(res.data.requests.sent);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!search.trim()) { setSearchResults([]); return; }
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/users/search?q=${encodeURIComponent(search)}`);
        setSearchResults(res.data.users);
      } catch {} finally { setSearching(false); }
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const handleAccept = async (userId) => {
    try {
      await api.post(`/friends/accept/${userId}`);
      const accepted = received.find(u => u._id === userId);
      setReceived(prev => prev.filter(u => u._id !== userId));
      if (accepted) setFriends(prev => [...prev, accepted]);
    } catch {}
  };

  const handleCancelRequest = async (userId) => {
    try {
      await api.delete(`/friends/request/${userId}`);
      setSent(prev => prev.filter(u => u._id !== userId));
    } catch {}
  };

  const handleSendRequest = async (userId) => {
    try {
      await api.post(`/friends/request/${userId}`);
      setSearchResults(prev => prev.map(u => u._id === userId ? { ...u, _requestSent: true } : u));
    } catch {}
  };

  const handleRemoveFriend = async (userId) => {
    try {
      await api.delete(`/friends/${userId}`);
      setFriends(prev => prev.filter(u => u._id !== userId));
    } catch {}
  };

  if (loading) return <div className="friends-loading"><div className="loader-spinner" /></div>;

  return (
    <div className="friends-page">
      <h1 className="page-title">Друзья</h1>

      {/* Search */}
      <div className="card friends-search-card">
        <input
          type="text"
          placeholder="🔍 Найти пользователей..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        {search && (
          <div className="search-results">
            {searching && <div className="search-loading">Ищем...</div>}
            {!searching && searchResults.length === 0 && (
              <div className="search-empty">Никого не найдено</div>
            )}
            {searchResults.map(u => (
              <UserCard
                key={u._id}
                user={u}
                actions={
                  u._requestSent
                    ? <span className="sent-label">Заявка отправлена</span>
                    : friends.some(f => f._id === u._id)
                      ? <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/messages/${u._id}`)}>💬 Написать</button>
                      : <button className="btn btn-primary btn-sm" onClick={() => handleSendRequest(u._id)}>+ Добавить</button>
                }
              />
            ))}
          </div>
        )}
      </div>

      {/* Incoming requests */}
      {received.length > 0 && (
        <div className="card friends-section">
          <h3 className="friends-section-title">Входящие заявки ({received.length})</h3>
          {received.map(u => (
            <UserCard
              key={u._id}
              user={u}
              actions={
                <>
                  <button className="btn btn-primary btn-sm" onClick={() => handleAccept(u._id)}>✓ Принять</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => handleCancelRequest(u._id)}>✕</button>
                </>
              }
            />
          ))}
        </div>
      )}

      {/* Sent requests */}
      {sent.length > 0 && (
        <div className="card friends-section">
          <h3 className="friends-section-title">Исходящие заявки ({sent.length})</h3>
          {sent.map(u => (
            <UserCard
              key={u._id}
              user={u}
              actions={
                <button className="btn btn-ghost btn-sm" onClick={() => handleCancelRequest(u._id)}>Отменить</button>
              }
            />
          ))}
        </div>
      )}

      {/* Friends list */}
      <div className="card friends-section">
        <h3 className="friends-section-title">Мои друзья ({friends.length})</h3>
        {friends.length === 0
          ? <div className="friends-empty">Друзей пока нет. Найдите людей через поиск!</div>
          : friends.map(u => (
            <UserCard
              key={u._id}
              user={u}
              actions={
                <>
                  <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/messages/${u._id}`)}>💬</button>
                  <button className="btn btn-danger btn-sm" onClick={() => handleRemoveFriend(u._id)}>Удалить</button>
                </>
              }
            />
          ))
        }
      </div>
    </div>
  );
}
