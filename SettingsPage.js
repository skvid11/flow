import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import './SettingsPage.css';

export default function SettingsPage() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [username, setUsername] = useState(user?.username || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [usernameStatus, setUsernameStatus] = useState(null);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmNewPw, setConfirmNewPw] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [alerts, setAlerts] = useState({});
  const avatarRef = useRef(null);
  const bannerRef = useRef(null);
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar);
  const [bannerPreview, setBannerPreview] = useState(user?.banner);

  const setAlert = (key, type, message) => {
    setAlerts(prev => ({ ...prev, [key]: { type, message } }));
    setTimeout(() => setAlerts(prev => { const n = { ...prev }; delete n[key]; return n; }), 4000);
  };

  const checkUsername = async (val) => {
    if (val === user.username) { setUsernameStatus('same'); return; }
    setUsernameStatus('checking');
    try {
      const res = await api.get(`/auth/check-username?username=${val.toLowerCase()}`);
      setUsernameStatus(res.data.available ? 'available' : 'taken');
    } catch { setUsernameStatus(null); }
  };

  const handleSaveProfile = async () => {
    if (usernameStatus === 'taken') return;
    setSaving(true);
    try {
      const data = new FormData();
      data.append('displayName', displayName);
      data.append('username', username.toLowerCase());
      data.append('bio', bio);
      const res = await api.patch('/users/me', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      updateUser(res.data.user);
      setAlert('profile', 'success', 'Профиль обновлён!');
    } catch (err) {
      setAlert('profile', 'error', err.response?.data?.message || 'Ошибка');
    } finally { setSaving(false); }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarPreview(URL.createObjectURL(file));
    const data = new FormData();
    data.append('avatar', file);
    try {
      const res = await api.patch('/users/me', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      updateUser(res.data.user);
      setAlert('avatar', 'success', 'Аватар обновлён!');
    } catch { setAlert('avatar', 'error', 'Ошибка загрузки аватара'); }
    avatarRef.current.value = '';
  };

  const handleRemoveAvatar = async () => {
    try {
      const data = new FormData();
      data.append('removeAvatar', 'true');
      const res = await api.patch('/users/me', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      updateUser(res.data.user);
      setAvatarPreview(null);
    } catch {}
  };

  const handleBannerChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBannerPreview(URL.createObjectURL(file));
    const data = new FormData();
    data.append('banner', file);
    try {
      const res = await api.patch('/users/me', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      updateUser(res.data.user);
      setAlert('banner', 'success', 'Баннер обновлён!');
    } catch { setAlert('banner', 'error', 'Ошибка загрузки баннера'); }
    bannerRef.current.value = '';
  };

  const handleRemoveBanner = async () => {
    try {
      const data = new FormData();
      data.append('removeBanner', 'true');
      const res = await api.patch('/users/me', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      updateUser(res.data.user);
      setBannerPreview(null);
    } catch {}
  };

  const handleChangePassword = async () => {
    if (!currentPw || !newPw || !confirmNewPw) { setAlert('pw', 'error', 'Заполните все поля'); return; }
    if (newPw !== confirmNewPw) { setAlert('pw', 'error', 'Новые пароли не совпадают'); return; }
    if (newPw.length < 8) { setAlert('pw', 'error', 'Минимум 8 символов'); return; }
    setSavingPw(true);
    try {
      await api.patch('/users/me/password', { currentPassword: currentPw, newPassword: newPw });
      setCurrentPw(''); setNewPw(''); setConfirmNewPw('');
      setAlert('pw', 'success', 'Пароль изменён!');
    } catch (err) {
      setAlert('pw', 'error', err.response?.data?.message || 'Ошибка');
    } finally { setSavingPw(false); }
  };

  const handleDeleteAccount = async () => {
    if (!deletePassword) return;
    setDeleting(true);
    try {
      await api.delete('/users/me', { data: { password: deletePassword } });
      logout();
      navigate('/login');
    } catch (err) {
      setAlert('delete', 'error', err.response?.data?.message || 'Ошибка');
    } finally { setDeleting(false); }
  };

  const AlertMsg = ({ k }) => alerts[k]
    ? <div className={`alert alert-${alerts[k].type}`}>{alerts[k].message}</div>
    : null;

  const usernameHint = {
    checking: <span className="username-hint checking">Проверяем...</span>,
    available: <span className="username-hint available">✓ Доступен</span>,
    taken: <span className="username-hint taken">✗ Занят</span>,
    same: null,
  }[usernameStatus];

  return (
    <div className="settings-page">
      <h1 className="page-title">Настройки</h1>

      {/* Banner */}
      <div className="settings-card card">
        <h3 className="settings-section-title">Баннер профиля</h3>
        <div className="banner-preview" style={{ backgroundImage: bannerPreview ? `url(${bannerPreview})` : undefined }}>
          {!bannerPreview && <span className="banner-placeholder">Нет баннера</span>}
        </div>
        <div className="settings-actions-row">
          <button className="btn btn-ghost btn-sm" onClick={() => bannerRef.current?.click()}>Загрузить баннер</button>
          {bannerPreview && <button className="btn btn-danger btn-sm" onClick={handleRemoveBanner}>Удалить</button>}
          <input ref={bannerRef} type="file" accept="image/*" onChange={handleBannerChange} hidden />
        </div>
        <AlertMsg k="banner" />
      </div>

      {/* Avatar + Profile Info */}
      <div className="settings-card card">
        <h3 className="settings-section-title">Аватар</h3>
        <div className="settings-avatar-row">
          {avatarPreview
            ? <img src={avatarPreview} alt="" className="avatar" style={{ width: 72, height: 72 }} />
            : <div className="avatar-placeholder" style={{ width: 72, height: 72, fontSize: 28 }}>{user?.displayName?.[0]}</div>
          }
          <div className="settings-actions-row">
            <button className="btn btn-ghost btn-sm" onClick={() => avatarRef.current?.click()}>Сменить аватар</button>
            {avatarPreview && <button className="btn btn-danger btn-sm" onClick={handleRemoveAvatar}>Удалить</button>}
            <input ref={avatarRef} type="file" accept="image/*" onChange={handleAvatarChange} hidden />
          </div>
        </div>
        <AlertMsg k="avatar" />
      </div>

      {/* Profile data */}
      <div className="settings-card card">
        <h3 className="settings-section-title">Данные профиля</h3>
        <div className="form-group"><label>Имя</label><input value={displayName} onChange={e => setDisplayName(e.target.value)} maxLength={60} /></div>
        <div className="form-group">
          <label>Никнейм</label>
          <div className="username-input-wrap">
            <span className="username-prefix">@</span>
            <input value={username} onChange={e => { setUsername(e.target.value); checkUsername(e.target.value); }} style={{ paddingLeft: 28 }} />
          </div>
          {usernameHint}
        </div>
        <div className="form-group"><label>О себе</label><textarea value={bio} onChange={e => setBio(e.target.value)} rows={3} maxLength={300} style={{ resize: 'vertical' }} /></div>
        <AlertMsg k="profile" />
        <button className="btn btn-primary btn-sm" onClick={handleSaveProfile} disabled={saving || usernameStatus === 'taken'}>
          {saving ? 'Сохраняем...' : 'Сохранить'}
        </button>
      </div>

      {/* Password */}
      <div className="settings-card card">
        <h3 className="settings-section-title">Смена пароля</h3>
        <div className="form-group"><label>Текущий пароль</label><input type="password" value={currentPw} onChange={e => setCurrentPw(e.target.value)} /></div>
        <div className="form-group"><label>Новый пароль</label><input type="password" value={newPw} onChange={e => setNewPw(e.target.value)} /></div>
        <div className="form-group"><label>Повторите новый пароль</label><input type="password" value={confirmNewPw} onChange={e => setConfirmNewPw(e.target.value)} /></div>
        <AlertMsg k="pw" />
        <button className="btn btn-primary btn-sm" onClick={handleChangePassword} disabled={savingPw}>
          {savingPw ? 'Сохраняем...' : 'Сменить пароль'}
        </button>
      </div>

      {/* Danger zone */}
      <div className="settings-card card settings-danger-card">
        <h3 className="settings-section-title" style={{ color: 'var(--danger)' }}>⚠️ Опасная зона</h3>
        {!showDeleteConfirm ? (
          <button className="btn btn-danger" onClick={() => setShowDeleteConfirm(true)}>Удалить аккаунт</button>
        ) : (
          <div className="delete-confirm-form">
            <p className="delete-warning">Это действие необратимо. Все ваши посты и данные будут удалены.</p>
            <div className="form-group">
              <label>Введите пароль для подтверждения</label>
              <input type="password" value={deletePassword} onChange={e => setDeletePassword(e.target.value)} />
            </div>
            <AlertMsg k="delete" />
            <div className="settings-actions-row">
              <button className="btn btn-danger" onClick={handleDeleteAccount} disabled={deleting || !deletePassword}>
                {deleting ? 'Удаляем...' : 'Подтвердить удаление'}
              </button>
              <button className="btn btn-ghost" onClick={() => { setShowDeleteConfirm(false); setDeletePassword(''); }}>Отмена</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
