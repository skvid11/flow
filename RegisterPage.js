import React, { useState, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import './AuthPages.css';

const useDebounce = (fn, delay) => {
  const timer = useRef(null);
  return useCallback((...args) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => fn(...args), delay);
  }, [fn, delay]);
};

export default function RegisterPage() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    email: '', password: '', confirmPassword: '',
    displayName: '', username: '', avatar: null,
  });
  const [errors, setErrors] = useState({});
  const [usernameStatus, setUsernameStatus] = useState(null); // null | 'checking' | 'available' | 'taken' | 'invalid'
  const [loading, setLoading] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const fileRef = useRef(null);
  const { login } = useAuth();
  const navigate = useNavigate();

  const checkUsername = async (username) => {
    if (!username) { setUsernameStatus(null); return; }
    setUsernameStatus('checking');
    try {
      const res = await api.get(`/auth/check-username?username=${username}`);
      setUsernameStatus(res.data.available ? 'available' : 'taken');
      if (!res.data.available && res.data.message) {
        setUsernameStatus('invalid');
      }
    } catch { setUsernameStatus(null); }
  };

  const debouncedCheckUsername = useDebounce(checkUsername, 500);

  const handleUsernameChange = (val) => {
    setForm(p => ({ ...p, username: val }));
    debouncedCheckUsername(val.toLowerCase());
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setForm(p => ({ ...p, avatar: file }));
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleStep1 = async (e) => {
    e.preventDefault();
    setErrors({});
    if (form.password !== form.confirmPassword) {
      setErrors({ confirm: 'Пароли не совпадают' });
      return;
    }
    if (form.password.length < 8) {
      setErrors({ password: 'Пароль должен быть не менее 8 символов' });
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/register/validate', {
        email: form.email,
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      setStep(2);
    } catch (err) {
      setErrors({ general: err.response?.data?.message || 'Ошибка' });
    } finally {
      setLoading(false);
    }
  };

  const handleStep2 = async (e) => {
    e.preventDefault();
    if (usernameStatus !== 'available') {
      setErrors({ username: 'Выберите доступный никнейм' });
      return;
    }
    setLoading(true);
    try {
      const data = new FormData();
      data.append('email', form.email);
      data.append('password', form.password);
      data.append('displayName', form.displayName);
      data.append('username', form.username.toLowerCase());
      if (form.avatar) data.append('avatar', form.avatar);

      const res = await api.post('/auth/register', data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      localStorage.setItem('flow_token', res.data.token);
      navigate('/');
    } catch (err) {
      setErrors({ general: err.response?.data?.message || 'Ошибка регистрации' });
    } finally {
      setLoading(false);
    }
  };

  const usernameHint = {
    checking: <span className="username-hint checking">Проверяем...</span>,
    available: <span className="username-hint available">✓ Доступен</span>,
    taken: <span className="username-hint taken">✗ Занят</span>,
    invalid: <span className="username-hint taken">✗ Только латиница/цифры/_ (3–30 символов)</span>,
  }[usernameStatus];

  return (
    <div className="auth-page">
      <div className="auth-bg">
        <div className="auth-orb auth-orb-1" />
        <div className="auth-orb auth-orb-2" />
      </div>

      <div className="auth-card fade-in">
        <div className="auth-logo">Flow</div>

        {/* Step indicator */}
        <div className="step-indicator">
          <div className={`step-dot ${step >= 1 ? 'active' : ''}`} />
          <div className="step-line" />
          <div className={`step-dot ${step >= 2 ? 'active' : ''}`} />
        </div>

        <h1 className="auth-title">{step === 1 ? 'Создать аккаунт' : 'Настройте профиль'}</h1>
        <p className="auth-subtitle">{step === 1 ? 'Шаг 1 из 2 — Учётные данные' : 'Шаг 2 из 2 — Ваш профиль'}</p>

        {errors.general && <div className="alert alert-error">{errors.general}</div>}

        {step === 1 ? (
          <form onSubmit={handleStep1} className="auth-form">
            <div className="form-group">
              <label>Почта</label>
              <input type="email" placeholder="you@example.com" value={form.email}
                onChange={e => setForm(p => ({ ...p, email: e.target.value }))} required autoFocus />
            </div>
            <div className="form-group">
              <label>Пароль</label>
              <input type="password" placeholder="Минимум 8 символов" value={form.password}
                onChange={e => setForm(p => ({ ...p, password: e.target.value }))} required />
              {errors.password && <span className="field-error">{errors.password}</span>}
            </div>
            <div className="form-group">
              <label>Подтверждение пароля</label>
              <input type="password" placeholder="Повторите пароль" value={form.confirmPassword}
                onChange={e => setForm(p => ({ ...p, confirmPassword: e.target.value }))} required />
              {errors.confirm && <span className="field-error">{errors.confirm}</span>}
            </div>
            <button type="submit" className="btn btn-primary btn-full btn-lg" disabled={loading}>
              {loading ? 'Проверяем...' : 'Продолжить'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleStep2} className="auth-form">
            {/* Avatar upload */}
            <div className="avatar-upload-area" onClick={() => fileRef.current?.click()}>
              {avatarPreview
                ? <img src={avatarPreview} alt="avatar" className="avatar-preview" />
                : <div className="avatar-upload-placeholder">
                    <span className="avatar-upload-icon">📷</span>
                    <span>Загрузить аватар</span>
                    <span className="avatar-upload-sub">Необязательно</span>
                  </div>
              }
              <input ref={fileRef} type="file" accept="image/*" onChange={handleAvatarChange} hidden />
            </div>

            <div className="form-group">
              <label>Имя <span className="required">*</span></label>
              <input type="text" placeholder="Иван Петров" value={form.displayName}
                onChange={e => setForm(p => ({ ...p, displayName: e.target.value }))} required maxLength={60} />
            </div>
            <div className="form-group">
              <label>Никнейм <span className="required">*</span></label>
              <div className="username-input-wrap">
                <span className="username-prefix">@</span>
                <input type="text" placeholder="username" value={form.username}
                  onChange={e => handleUsernameChange(e.target.value)} required style={{ paddingLeft: 28 }} />
              </div>
              {usernameHint}
              {errors.username && <span className="field-error">{errors.username}</span>}
            </div>

            <div className="auth-step2-buttons">
              <button type="button" className="btn btn-ghost" onClick={() => setStep(1)}>← Назад</button>
              <button type="submit" className="btn btn-primary btn-lg" disabled={loading || usernameStatus !== 'available'}>
                {loading ? 'Создаём...' : 'Создать аккаунт'}
              </button>
            </div>
          </form>
        )}

        <p className="auth-switch">
          Уже есть аккаунт? <Link to="/login">Войти</Link>
        </p>
      </div>
    </div>
  );
}
