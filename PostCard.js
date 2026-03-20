import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import './PostCard.css';

const HeartIcon = ({ filled }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
  </svg>
);
const CommentIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
  </svg>
);
const TrashIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>
  </svg>
);

const VerifiedBadge = () => (
  <span className="badge-verified" title="Верифицированный аккаунт">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="var(--cyan)" stroke="none">
      <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
    </svg>
  </span>
);

const formatDate = (dateStr) => {
  const d = new Date(dateStr);
  const now = new Date();
  const diff = Math.floor((now - d) / 1000);
  if (diff < 60) return 'только что';
  if (diff < 3600) return `${Math.floor(diff/60)} мин.`;
  if (diff < 86400) return `${Math.floor(diff/3600)} ч.`;
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
};

export default function PostCard({ post, currentUser, onLike, onComment, onDelete }) {
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isLiked = post.likes?.some(id => id === currentUser?._id || id?._id === currentUser?._id);
  const isOwner = post.author?._id === currentUser?._id || post.author === currentUser?._id;
  const isAdmin = currentUser?.isAdmin;
  const author = post.author;

  const handleComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSubmitting(true);
    await onComment(post._id, commentText);
    setCommentText('');
    setSubmitting(false);
  };

  const renderMedia = (mediaArr) => {
    if (!mediaArr?.length) return null;
    const images = mediaArr.filter(m => m.type === 'image');
    const videos = mediaArr.filter(m => m.type === 'video');
    const docs = mediaArr.filter(m => m.type === 'document');

    return (
      <div className="post-media">
        {images.length > 0 && (
          <div className={`post-images post-images-${Math.min(images.length, 4)}`}>
            {images.slice(0, 4).map((m, i) => (
              <a key={i} href={m.url} target="_blank" rel="noopener noreferrer">
                <img src={m.url} alt="" className="post-image" />
                {i === 3 && images.length > 4 && <div className="post-images-more">+{images.length - 4}</div>}
              </a>
            ))}
          </div>
        )}
        {videos.map((m, i) => (
          <video key={i} src={m.url} controls className="post-video" />
        ))}
        {docs.map((m, i) => (
          <a key={i} href={m.url} target="_blank" rel="noopener noreferrer" className="post-doc">
            📄 {m.filename}
          </a>
        ))}
      </div>
    );
  };

  return (
    <div className="post-card card fade-in">
      {/* Scam warning banner */}
      {author?.scamBan?.isActive && (
        <div className="post-scam-banner">⚠️ Внимание: проблемный аккаунт</div>
      )}

      {/* Header */}
      <div className="post-header">
        <Link to={`/profile/${author?.username}`} className="post-author-link">
          {author?.avatar
            ? <img src={author.avatar} alt="" className="avatar" style={{ width: 42, height: 42 }} />
            : <div className="avatar-placeholder" style={{ width: 42, height: 42, fontSize: 16 }}>{author?.displayName?.[0]}</div>
          }
          <div className="post-author-info">
            <span className="post-author-name">
              {author?.displayName}
              {author?.isVerified && <VerifiedBadge />}
              {author?.scamBan?.isActive && <span className="badge-scam">⚠️ SCAM</span>}
            </span>
            <span className="post-author-handle">@{author?.username} · {formatDate(post.createdAt)}</span>
          </div>
        </Link>
        {(isOwner || isAdmin) && (
          <div className="post-menu">
            {!confirmDelete
              ? <button className="post-menu-btn" onClick={() => setConfirmDelete(true)} title="Удалить"><TrashIcon /></button>
              : (
                <div className="post-delete-confirm">
                  <span>Удалить?</span>
                  <button className="btn btn-danger btn-sm" onClick={() => onDelete(post._id)}>Да</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDelete(false)}>Нет</button>
                </div>
              )
            }
          </div>
        )}
      </div>

      {/* Content */}
      {post.text && <p className="post-text">{post.text}</p>}
      {renderMedia(post.media)}

      {/* Actions */}
      <div className="post-actions">
        <button
          className={`post-action ${isLiked ? 'liked' : ''}`}
          onClick={() => onLike(post._id)}
        >
          <HeartIcon filled={isLiked} />
          <span>{post.likes?.length || 0}</span>
        </button>
        <button className="post-action" onClick={() => setShowComments(!showComments)}>
          <CommentIcon />
          <span>{post.comments?.length || 0}</span>
        </button>
      </div>

      {/* Comments */}
      {showComments && (
        <div className="post-comments">
          <div className="divider" />
          {post.comments?.map((c, i) => (
            <div key={i} className="comment">
              {c.author?.avatar
                ? <img src={c.author.avatar} alt="" className="avatar" style={{ width: 30, height: 30 }} />
                : <div className="avatar-placeholder" style={{ width: 30, height: 30, fontSize: 12 }}>{c.author?.displayName?.[0]}</div>
              }
              <div className="comment-content">
                <span className="comment-author">{c.author?.displayName}</span>
                <span className="comment-text">{c.text}</span>
              </div>
            </div>
          ))}
          <form onSubmit={handleComment} className="comment-form">
            <input
              type="text"
              placeholder="Написать комментарий..."
              value={commentText}
              onChange={e => setCommentText(e.target.value)}
              maxLength={1000}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={submitting || !commentText.trim()}>
              {submitting ? '...' : 'Отправить'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
