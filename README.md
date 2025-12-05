# CU Backend Server

REST API для мобильного приложения CU (торговля пирогами и сладостями).

## Стек технологий

- **Node.js** - JavaScript Runtime
- **Express.js** - Web Framework
- **MongoDB** - NoSQL Database
- **JWT** - Аутентификация
- **Mongoose** - ODM для MongoDB

## Установка

```bash
# Клонировать репозиторий
cd server

# Установить зависимости
npm install

# Создать .env файл (скопировать из .env.example)
cp .env.example .env
```

## Конфигурация

Отредактируйте `.env` файл:

```env
MONGODB_URI=mongodb://localhost:27017/cu-app
PORT=5000
JWT_SECRET=your_secret_key
API_URL=http://localhost:5000
```

## Запуск

### Development (с автоперезагрузкой)
```bash
npm run dev
```

### Production
```bash
npm start
```

## API Endpoints

### Authentication (`/api/auth`)
- `POST /register` - Регистрация
- `POST /login` - Логин
- `GET /me` - Получить текущего пользователя

### Products (`/api/products`)
- `GET /` - Получить все продукты (с фильтрацией по категориям)
- `GET /:id` - Получить один продукт
- `POST /` - Создать продукт (админ)
- `PUT /:id` - Обновить продукт (админ)
- `DELETE /:id` - Удалить продукт (админ)

### Orders (`/api/orders`)
- `GET /my-orders` - Получить заказы пользователя
- `GET /:id` - Получить один заказ
- `POST /` - Создать заказ
- `PATCH /:id/status` - Обновить статус (админ)

### Users (`/api/users`)
- `GET /profile` - Получить профиль
- `PUT /profile` - Обновить профиль
- `POST /change-password` - Изменить пароль

## Структура проекта

```
server/
├── src/
│   ├── models/          # Mongoose schemas
│   ├── routes/          # API routes
│   ├── middleware/      # Custom middleware
│   ├── controllers/     # (планируется)
│   └── index.js         # Entry point
├── .env.example
├── package.json
└── README.md
```

## Примеры запросов

### Регистрация
```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "john_doe",
    "email": "john@example.com",
    "password": "password123",
    "confirmPassword": "password123"
  }'
```

### Логин
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "password": "password123"
  }'
```

### Получить продукты
```bash
curl http://localhost:5000/api/products?category=cakes&page=1&limit=10
```

## Установка MongoDB

### Локально (Windows)
1. Скачайте [MongoDB Community](https://www.mongodb.com/try/download/community)
2. Установите с дефолтными настройками
3. MongoDB будет доступна на `mongodb://localhost:27017`

### Облако (MongoDB Atlas)
1. Создайте аккаунт на [mongodb.com](https://www.mongodb.com)
2. Создайте кластер
3. Получите connection string
4. Обновите `MONGODB_URI` в `.env`

## Дальнейшее развитие

- [ ] Контроллеры для разделения логики
- [ ] Валидация с помощью Joi
- [ ] Unit тесты
- [ ] Документация Swagger/OpenAPI
- [ ] Rate limiting
- [ ] Логирование
- [ ] Upload изображений (Cloudinary/AWS S3)
