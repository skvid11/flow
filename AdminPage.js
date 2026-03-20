import React, { useState, useEffect, useCallback } from 'react';
import api from '../utils/api';
import './AdminPage.css';

const StatCard = ({ label, value, color }) => (
  <div className="stat-card card">
    <div className="stat-value" style={{ color }}>{value}</div>
    <div className="stat-label">{label}</div>
  </div>
);

const UserRow = ({ u, onDelete, onVerify, onBan, onLiftBan }) => {
  const [banDate, setBanDate] = useState('');
  const [banReason, setBanReason] = useState('');
  const [showBanForm, setShowBanForm] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);

  const minDate = new Date(Date.now() + 60000).toISOString().slice(0, 16);

  return (
    <div className="admin-user-row">
      <div className="admin-user-info">
        {u.avatar
          ? <img src={u.avatar} alt="" className="avatar" style={{ width: 40, height: 40 }} />
          : <div className="avatar-placeholder" style={{ width: 40, height: 40, fontSize: 15 }}>{u.displayName?.[0]}</div>
        }
        <div className="admin-user-details">
          <span className="admin-user-name">
            {u.displayName}
            {u.isAdmin && <span className="badge-admin">ADMIN</span>}
            {u.isVerified && <span className="badge-verified-sm">✓</span>}
            {u.scamBan?.isActive && <span className="badge-scam-sm">SCAM</span>}
          </span>
          <span className="admin-user-meta">@{u.username} · {u.email}</span>
          {u.scamBan?.isActive && (
            <span className="admin-ban-info">
              Бан до: {new Date(u.scamBan.expiresAt).toLocaleString('ru-RU')}
              {u.scamBan.reason && ` · ${u.scamBan.reason}`}
            </span>
          )}
        </div>
      </div>

      <div className="admin-user-actions">
        <button className={`btn btn-sm ${u.isVerified ? 'btn-ghost' : 'btn-verify'}`} onClick={() => onVerify(u._id)}>
          {u.isVerified ? '✓ Убрать галочку' : '✓ Верифицировать'}
        </button>

        {u.scamBan?.isActive
          ? <button className="btn btn-sm btn-ghost" onClick={() => onLiftBan(u._id)}>🔓 Снять бан</button>
          : (
            <>
              <button className="btn btn-sm btn-ban" onClick={() => setShowBanForm(!showBanForm)}>
                ⚠️ Scam-бан
              </button>
              {showBanForm && (
                <div className="ban-form">
                  <input
                    type="datetime-local"
                    min={minDate}
                    value={banDate}
                    onChange={e => setBanDate(e.target.value)}
                    style={{ fontSize: 12, padding: '6px 10px' }}
                  />
                  <input
                    type="text"
                    placeholder="Причина (необязательно)"
                    value={banReason}
                    onChange={e => setBanReason(e.target.value)}
                    style={{ fontSize: 12, padding: '6px 10px' }}
                  />
                  <button
                    className="btn btn-danger btn-sm"
                    disabled={!banDate}
                    onClick={() => { onBan(u._id, banReason, banDate); setShowBanForm(false); }}
                  >
                    Применить
                  </button>
                </div>
              )}
            </>
          )
        }

        {!u.isAdmin && (
          !confirmDel
            ? <button className="btn btn-danger btn-sm" onClick={() => setConfirmDel(true)}>🗑 Удалить</button>
            : (
              <div className="confirm-del">
                <span>Удалить аккаунт?</span>
                <button className="btn btn-danger btn-sm" onClick={() => { onDelete(u._id); setConfirmDel(false); }}>Да</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDel(false)}>Нет</button>
              </div>
            )
        )}
      </div>
    </div>
  );
};

export default function AdminPage() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const LIMIT = 15;

  const fetchStats = async () => {
    try {
      const res = await api.get('/admin/stats');
      setStats(res.data);
    } catch {}
  };

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/admin/users?search=${encodeURIComponent(search)}&page=${page}&limit=${LIMIT}`);
      setUsers(res.data.users);
      setTotal(res.data.total);
    } catch {}
    setLoading(false);
  }, [search, page]);

  useEffect(() => { fetchStats(); }, []);
  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const handleDelete = async (userId) => {
    try {
      await api.delete(`/admin/users/${userId}`);
      setUsers(prev => prev.filter(u => u._id !== userId));
      fetchStats();
    } catch {}
  };

  const handleVerify = async (userId) => {
    try {
      const res = await api.post(`/admin/users/${userId}/verify`);
      setUsers(prev => prev.map(u => u._id === userId ? { ...u, isVerified: res.data.isVerified } : u));
    } catch {}
  };

  const handleBan = async (userId, reason, expiresAt) => {
    try {
      const res = await api.post(`/admin/users/${userId}/scam`, { reason, expiresAt });
      setUsers(prev => prev.map(u => u._id === userId ? { ...u, scamBan: res.data.scamBan } : u));
      fetchStats();
    } catch {}
  };

  const handleLiftBan = async (userId) => {
    try {
      await api.delete(`/admin/users/${userId}/scam`);
      setUsers(prev => prev.map(u =>
        u._id === userId ? { ...u, scamBan: { ...u.scamBan, isActive: false } } : u
      ));
      fetchStats();
    } catch {}
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="admin-page">
      <h1 className="page-title">⚙️ Административная панель</h1>

      {/* Stats */}
      {stats && (
        <div className="stats-grid">
          <StatCard label="Всего пользователей" value={stats.totalUsers} color="var(--cyan)" />
          <StatCard label="Постов сегодня" value={stats.postsToday} color="var(--blue-300)" />
          <StatCard label="Активных банов" value={stats.activeBans} color="var(--danger)" />
        </div>
      )}

      {/* User chart (basic) */}
      {stats?.usersByDay?.length > 0 && (
        <div className="card admin-chart-card">
          <div className="admin-chart-title">Регистрации за 7 дней</div>
          <div className="admin-bar-chart">
            {stats.usersByDay.map((d, i) => {
              const maxVal = Math.max(...stats.usersByDay.map(x => x.count));
              const pct = maxVal > 0 ? (d.count / maxVal) * 100 : 0;
              return (
                <div key={i} className="admin-bar-col">
                  <span className="admin-bar-val">{d.count}</span>
                  <div className="admin-bar-wrap">
                    <div className="admin-bar" style={{ height: `${Math.max(pct, 4)}%` }} />
                  </div>
                  <span className="admin-bar-label">{d._id.slice(5)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* User management */}
      <div className="card admin-users-card">
        <div className="admin-users-header">
          <h2 className="admin-section-title">Пользователи ({total})</h2>
          <input
            type="text"
            placeholder="Поиск по имени, почте, нику..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="admin-search"
          />
        </div>

        {loading ? (
          <div className="admin-loading">Загружаем...</div>
        ) : users.length === 0 ? (
          <div className="admin-empty">Пользователи не найдены</div>
        ) : (
          <div className="admin-users-list">
            {users.map(u => (
              <UserRow
                key={u._id}
                u={u}
                onDelete={handleDelete}
                onVerify={handleVerify}
                onBan={handleBan}
                onLiftBan={handleLiftBan}
              />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="admin-pagination">
            <button className="btn btn-ghost btn-sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Назад</button>
            <span>{page} / {totalPages}</span>
            <button className="btn btn-ghost btn-sm" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Вперёд →</button>
          </div>
        )}
      </div>
    </div>
  );
}
