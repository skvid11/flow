import React, { useState, useEffect, useRef, useCallback } from 'react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import PostCard from '../components/feed/PostCard';
import './FeedPage.css';

export default function FeedPage() {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [postText, setPostText] = useState('');
  const [postFiles, setPostFiles] = useState([]);
  const [posting, setPosting] = useState(false);
  const [isPublic, setIsPublic] = useState(true);
  const fileRef = useRef(null);
  const loaderRef = useRef(null);

  const fetchFeed = useCallback(async (pg = 1, reset = false) => {
    try {
      const res = await api.get(`/posts/feed?page=${pg}&limit=15`);
      const newPosts = res.data.posts;
      setPosts(prev => reset ? newPosts : [...prev, ...newPosts]);
      setHasMore(newPosts.length === 15);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchFeed(1, true); }, [fetchFeed]);

  // Infinite scroll
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore && !loading) {
        const nextPage = page + 1;
        setPage(nextPage);
        fetchFeed(nextPage);
      }
    }, { threshold: 0.1 });
    if (loaderRef.current) observer.observe(loaderRef.current);
    return () => observer.disconnect();
  }, [hasMore, loading, page, fetchFeed]);

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!postText.trim() && postFiles.length === 0) return;
    setPosting(true);
    try {
      const data = new FormData();
      data.append('text', postText);
      data.append('isPublic', isPublic);
      postFiles.forEach(f => data.append('media', f));

      const res = await api.post('/posts', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      setPosts(prev => [res.data.post, ...prev]);
      setPostText('');
      setPostFiles([]);
    } catch (err) {
      console.error(err);
    } finally {
      setPosting(false);
    }
  };

  const handleFileAdd = (e) => {
    const files = Array.from(e.target.files || []);
    setPostFiles(prev => [...prev, ...files].slice(0, 5));
    fileRef.current.value = '';
  };

  const removeFile = (idx) => setPostFiles(prev => prev.filter((_, i) => i !== idx));

  const handleLike = async (postId) => {
    try {
      const res = await api.post(`/posts/${postId}/like`);
      setPosts(prev => prev.map(p =>
        p._id === postId ? { ...p, likes: res.data.liked
          ? [...p.likes, user._id]
          : p.likes.filter(id => id !== user._id)
        } : p
      ));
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

  const avatarDisplay = user?.avatar
    ? <img src={user.avatar} alt="" className="avatar" style={{ width: 40, height: 40 }} />
    : <div className="avatar-placeholder" style={{ width: 40, height: 40, fontSize: 16 }}>{user?.displayName?.[0]}</div>;

  const getFileIcon = (file) => {
    if (file.type.startsWith('image/')) return '🖼️';
    if (file.type.startsWith('video/')) return '🎬';
    return '📄';
  };

  return (
    <div className="feed-page">
      <h1 className="page-title">Лента</h1>

      {/* Post creator */}
      <div className="card post-creator fade-in">
        <div className="post-creator-top">
          {avatarDisplay}
          <textarea
            className="post-textarea"
            placeholder="Что у вас нового?"
            value={postText}
            onChange={e => setPostText(e.target.value)}
            rows={postText ? 3 : 1}
            maxLength={5000}
          />
        </div>

        {postFiles.length > 0 && (
          <div className="post-file-previews">
            {postFiles.map((f, i) => (
              <div key={i} className="post-file-chip">
                <span>{getFileIcon(f)}</span>
                <span className="post-file-name">{f.name}</span>
                <button onClick={() => removeFile(i)} className="post-file-remove">✕</button>
              </div>
            ))}
          </div>
        )}

        <div className="post-creator-footer">
          <div className="post-creator-actions">
            <button className="post-action-btn" onClick={() => fileRef.current?.click()} title="Прикрепить файл">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/></svg>
            </button>
            <input ref={fileRef} type="file" multiple accept="image/*,video/*,.pdf,.doc,.docx,.txt,.zip" onChange={handleFileAdd} hidden />
            <label className="post-visibility-toggle">
              <input type="checkbox" checked={isPublic} onChange={e => setIsPublic(e.target.checked)} />
              <span>{isPublic ? '🌐 Публично' : '👥 Друзья'}</span>
            </label>
          </div>
          <button
            className="btn btn-primary btn-sm"
            onClick={handleCreatePost}
            disabled={posting || (!postText.trim() && postFiles.length === 0)}
          >
            {posting ? 'Публикуем...' : 'Опубликовать'}
          </button>
        </div>
      </div>

      {/* Feed */}
      {loading && posts.length === 0 ? (
        <div className="feed-loading">
          {[1,2,3].map(i => <div key={i} className="post-skeleton" />)}
        </div>
      ) : posts.length === 0 ? (
        <div className="feed-empty">
          <p>🌊 Пока нет постов. Добавьте друзей или создайте первый пост!</p>
        </div>
      ) : (
        <>
          {posts.map(post => (
            <PostCard
              key={post._id}
              post={post}
              currentUser={user}
              onLike={handleLike}
              onComment={handleComment}
              onDelete={handleDelete}
            />
          ))}
          <div ref={loaderRef} className="feed-loader">
            {hasMore && <div className="loader-spinner" />}
          </div>
        </>
      )}
    </div>
  );
}
