# Flow — Социальная сеть

Полнофункциональная социальная сеть с лентой постов, мессенджером, уведомлениями, верификацией и административной панелью.

---

## Стек технологий

| Слой | Технология |
|------|-----------|
| Frontend | React 18 + React Router 6 |
| Backend | Node.js + Express |
| База данных | MongoDB + Mongoose |
| Реальное время | Socket.IO |
| Аутентификация | JWT + bcryptjs |
| Деплой | Docker + Docker Compose + Nginx |

---

## Структура проекта

```
flow/
├── backend/
│   ├── models/          # Mongoose-модели (User, Post, Message, Notification)
│   ├── routes/          # Express-роуты (auth, posts, admin, messages, friends, users)
│   ├── middleware/       # JWT-защита, проверка прав администратора
│   ├── utils/           # Подключение к БД, планировщик авто-снятия банов
│   ├── uploads/         # Загружаемые файлы (монтируется как volume)
│   ├── server.js        # Точка входа, Socket.IO, cron
│   ├── .env.example     # Шаблон переменных окружения
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── context/     # AuthContext, SocketContext
│   │   ├── pages/       # Login, Register, Feed, Profile, Messenger, Notifications, Friends, Settings, Admin
│   │   ├── components/  # Layout (навигация), PostCard
│   │   ├── utils/       # Axios-клиент с JWT-интерцептором
│   │   └── styles/      # Глобальные CSS-переменные (синяя тема)
│   ├── public/
│   ├── nginx.conf       # Прокси API + SPA fallback
│   └── Dockerfile
├── docker-compose.yml
└── .gitignore
```

---

## Быстрый запуск (рекомендуется)

### Требования
- Docker Desktop 4.x+
- Docker Compose v2+

### 1. Клонируйте / распакуйте проект

```bash
cd flow
```

### 2. Создайте файл `.env` в папке `backend/`

```bash
cp backend/.env.example backend/.env
```

Откройте `backend/.env` и заполните:

```env
PORT=5000
NODE_ENV=production
MONGODB_URI=mongodb://mongodb:27017/flow_db
JWT_SECRET=замените_на_случайную_длинную_строку
JWT_EXPIRES_IN=7d

# Данные администратора — хранятся ТОЛЬКО здесь, нигде в коде не упоминаются
ADMIN_EMAIL=ваш_admin_email@example.com
ADMIN_PASSWORD=ваш_надёжный_пароль

MAX_FILE_SIZE=52428800
UPLOAD_PATH=./uploads
CLIENT_URL=http://localhost:3000
```

> ⚠️ **Никогда не коммитьте `.env` в git!** Файл уже добавлен в `.gitignore`.

### 3. Запустите

```bash
docker-compose up --build
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:5000/api

### 4. Первый вход администратора

1. Перейдите на http://localhost:3000/register
2. Используйте email, указанный в `ADMIN_EMAIL`
3. После входа в меню появится пункт **⚙️ Админ панель**

---

## Запуск без Docker (для разработки)

### Требования
- Node.js 18+
- MongoDB (локально или MongoDB Atlas)

### Backend

```bash
cd backend
npm install
cp .env.example .env
# Отредактируйте .env
npm run dev
```

### Frontend

```bash
cd frontend
npm install
npm start
```

---

## API — краткая справка

### Аутентификация

| Метод | Путь | Описание |
|-------|------|----------|
| POST | `/api/auth/register/validate` | Шаг 1: проверка email/пароля |
| POST | `/api/auth/register` | Шаг 2: полная регистрация (multipart) |
| POST | `/api/auth/login` | Вход |
| GET | `/api/auth/me` | Текущий пользователь |
| GET | `/api/auth/check-username?username=` | Проверка уникальности ника |

### Посты

| Метод | Путь | Описание |
|-------|------|----------|
| GET | `/api/posts/feed` | Лента (с пагинацией) |
| POST | `/api/posts` | Создать пост (multipart) |
| POST | `/api/posts/:id/like` | Лайк/снять лайк |
| POST | `/api/posts/:id/comment` | Комментарий |
| DELETE | `/api/posts/:id` | Удалить пост |
| GET | `/api/posts/user/:userId` | Посты пользователя |

### Пользователи

| Метод | Путь | Описание |
|-------|------|----------|
| GET | `/api/users/by-username/:username` | Профиль по нику |
| GET | `/api/users/search?q=` | Поиск |
| PATCH | `/api/users/me` | Обновить профиль |
| PATCH | `/api/users/me/password` | Сменить пароль |
| DELETE | `/api/users/me` | Удалить аккаунт |
| GET | `/api/users/notifications` | Уведомления |

### Друзья

| Метод | Путь | Описание |
|-------|------|----------|
| GET | `/api/friends` | Список друзей + заявки |
| POST | `/api/friends/request/:userId` | Отправить заявку |
| POST | `/api/friends/accept/:userId` | Принять заявку |
| DELETE | `/api/friends/request/:userId` | Отменить заявку |
| DELETE | `/api/friends/:userId` | Удалить из друзей |

### Сообщения

| Метод | Путь | Описание |
|-------|------|----------|
| GET | `/api/messages/conversations` | Список диалогов |
| GET | `/api/messages/:userId` | История с пользователем |
| POST | `/api/messages/:userId` | Отправить сообщение |

### Администратор (требуется `isAdmin: true`)

| Метод | Путь | Описание |
|-------|------|----------|
| GET | `/api/admin/stats` | Статистика |
| GET | `/api/admin/users` | Список пользователей (с поиском) |
| DELETE | `/api/admin/users/:id` | Удалить пользователя и все данные |
| POST | `/api/admin/users/:id/verify` | Выдать/убрать синюю галочку |
| POST | `/api/admin/users/:id/scam` | Наложить Scam-бан с датой |
| DELETE | `/api/admin/users/:id/scam` | Снять бан досрочно |

---

## Схема базы данных

### User
```
_id, email, password (bcrypt), displayName, username,
avatar, banner, bio, isAdmin, isVerified,
scamBan: { isActive, reason, startedAt, expiresAt, liftedAt, liftedReason },
friends[], friendRequests: { sent[], received[] },
isDeleted, deletedAt
```

### Post
```
_id, author (ref User), text, media[],
likes[], comments[{ author, text, createdAt }],
isPublic, isDeleted, deletedAt
```

### Message
```
_id, sender (ref User), recipient (ref User),
text, media[], isRead, blockedByScam, isDeleted
```

### Notification
```
_id, recipient (ref User), sender (ref User),
type (like|comment|friend_request|friend_accepted),
post (ref Post), isRead
```

---

## Безопасность

- **Пароли** хэшируются bcryptjs (cost factor 12) — никогда не хранятся в открытом виде
- **JWT** токены подписаны случайным секретом из `.env`
- **Данные администратора** хранятся ТОЛЬКО в `.env`, нигде в коде не упоминаются
- **Shadow ban** (Scam): посты не видны в общей ленте, сообщения не доставляются
- **Авто-снятие бана**: cron-задача каждую минуту проверяет истёкшие баны
- **Soft delete**: пользователи и посты помечаются `isDeleted: true`, не стираются из БД
- Все закрытые роуты защищены middleware `protect` (JWT)
- Все admin-роуты дополнительно защищены middleware `adminOnly`

---

## WebSocket события

| Событие | Направление | Описание |
|---------|-------------|----------|
| `user:online` | client → server | Пользователь онлайн |
| `users:online` | server → all | Список онлайн-пользователей |
| `message:send` | client → server | Отправить сообщение |
| `message:{userId}` | server → client | Получить сообщение |
| `typing:start` | client → server | Начал печатать |
| `typing:stop` | client → server | Перестал печатать |

---

## Генерация безопасного JWT_SECRET

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

---

## Возможные расширения

- Email-верификация при регистрации
- Хранение файлов в AWS S3 / Cloudflare R2 (вместо локального диска)
- Redis для кэширования ленты
- Push-уведомления (Web Push API)
- Истории (Stories) в стиле Instagram
- Реакции на посты (несколько эмодзи)
