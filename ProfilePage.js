import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import PostCard from '../components/feed/PostCard';
import './ProfilePage.css';

export default function ProfilePage() {
  const { username } = useParams();
  const { user: currentUser } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [friendStatus, setFriendStatus] = useState(null); // null | 'friend' | 'sent' | 'received'

  const isOwnProfile = !username || username === currentUser?.username;

  useEffect(() => {
    const fetchProfile = async () => {
      setLoading(true);
      try {
        const targetUsername = username || currentUser?.username;
        const [profileRes, postsRes] = await Promise.all([
          api.get(`/users/by-username/${targetUsername}`),
          api.get(`/posts/user/${isOwnProfile ? currentUser?._id : 'placeholder'}`),
        ]);
        const p = profileRes.data.user;
        setProfile(p);

        // Fetch posts by userId
        const pr = await api.get(`/posts/user/${p._id}`);
        setPosts(pr.data.posts);

        // Determine friend status
        if (!isOwnProfile) {
          const me = await api.get('/auth/me');
          const meUser = me.data.user;
          if (meUser.friends?.includes(p._id)) setFriendStatus('friend');
          else if (meUser.friendRequests?.sent?.includes(p._id)) setFriendStatus('sent');
          else if (meUser.friendRequests?.received?.includes(p._id)) setFriendStatus('received');
          else setFriendStatus(null);
        }
      } catch { navigate('/'); }
      finally { setLoading(false); }
    };
    fetchProfile();
  }, [username, currentUser, isOwnProfile, navigate]);

  const handleFriendAction = async () => {
    try {
      if (friendStatus === null) {
        await api.post(`/friends/request/${profile._id}`);
        setFriendStatus('sent');
      } else if (friendStatus === 'sent') {
        await api.delete(`/friends/request/${profile._id}`);
        setFriendStatus(null);
      } else if (friendStatus === 'received') {
        await api.post(`/friends/accept/${profile._id}`);
        setFriendStatus('friend');
      } else if (friendStatus === 'friend') {
        await api.delete(`/friends/${profile._id}`);
        setFriendStatus(null);
      }
    } catch {}
  };

  const handleLike = async (postId) => {
    try {
      const res = await api.post(`/posts/${postId}/like`);
      setPosts(prev => prev.map(p => p._id === postId ? { ...p, likes: res.data.liked ? [...p.likes, currentUser._id] : p.likes.filter(id => id !== currentUser._id) } : p));
    } catch {}
  };

  const handleComment = async (postId, text) => {
    try {
      const res = await api.post(`/posts/${postId}/comment`, { text });
      setPosts(prev => prev.map(p => p._id === postId ? res.data.post : p));
    } catch {}
  };

  const handleDelete = async (postId) => {
    try {
      await api.delete(`/posts/${postId}`);
      setPosts(prev => prev.filter(p => p._id !== postId));
    } catch {}
  };

  if (loading) return <div className="profile-loading"><div className="loader-spinner" /></div>;
  if (!profile) return null;

  const friendBtnLabel = {
    null: '+ Добавить в друзья',
    sent: '✓ Заявка отправлена',
    received: '✓ Принять заявку',
    friend: '👥 Друзья',
  }[String(friendStatus)];

  return (
    <div className="profile-page">
      {/* Banner */}
      <div className="profile-banner" style={{ backgroundImage: profile.banner ? `url(${profile.banner})` : undefined }}>
        {!profile.banner && <div className="profile-banner-default" />}
      </div>

      {/* Profile header */}
      <div className="card profile-header-card">
        <div className="profile-avatar-wrap">
          {profile.avatar
            ? <img src={profile.avatar} alt="" className="avatar profile-avatar" />
            : <div className="avatar-placeholder profile-avatar" style={{ fontSize: 36 }}>{profile.displayName?.[0]}</div>
          }
        </div>

        <div className="profile-info">
          <div className="profile-name-row">
            <h2 className="profile-display-name">
              {profile.displayName}
              {profile.isVerified && (
                <span className="badge-verified" title="Верифицированный аккаунт">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="var(--cyan)"><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                </span>
              )}
            </h2>
            {profile.scamBan?.isActive && (
              <div className="badge-scam">⚠️ SCAM — Внимание: проблемный аккаунт</div>
            )}
          </div>
          <p className="profile-handle">@{profile.username}</p>
          {profile.bio && <p className="profile-bio">{profile.bio}</p>}
          <p className="profile-joined">На Flow с {new Date(profile.createdAt).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}</p>
        </div>

        <div className="profile-actions">
          {isOwnProfile ? (
            <Link to="/settings" className="btn btn-ghost btn-sm">Редактировать профиль</Link>
          ) : (
            <>
              <button
                className={`btn btn-sm ${friendStatus === 'friend' ? 'btn-ghost' : 'btn-primary'}`}
                onClick={handleFriendAction}
              >
                {friendBtnLabel}
              </button>
              {friendStatus === 'friend' && (
                <Link to={`/messages/${profile._id}`} className="btn btn-ghost btn-sm">💬 Написать</Link>
              )}
            </>
          )}
        </div>
      </div>

      {/* Posts */}
      <h3 className="profile-posts-title">Посты ({posts.length})</h3>
      {posts.length === 0 ? (
        <div className="profile-empty">Нет постов пока что.</div>
      ) : (
        posts.map(post => (
          <PostCard key={post._id} post={post} currentUser={currentUser} onLike={handleLike} onComment={handleComment} onDelete={handleDelete} />
        ))
      )}
    </div>
  );
}
