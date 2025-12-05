# Docker для разработки (если нужен)

## Запуск MongoDB в контейнере

```bash
# Запустить MongoDB
docker run -d -p 27017:27017 --name cu_mongo mongo:7.0

# Проверить что запустилась
docker ps

# Остановить
docker stop cu_mongo
docker rm cu_mongo
```

## Запуск всего приложения через Docker Compose

```bash
# Запустить MongoDB + Server
docker-compose up

# В фоне
docker-compose up -d

# Остановить
docker-compose down

# Посмотреть логи
docker-compose logs -f

# Пересобрать образ (если изменили код)
docker-compose up --build
```

## Если хотите использовать Docker

1. Установите [Docker Desktop](https://www.docker.com/products/docker-desktop/)
2. Запустите: `docker-compose up`
3. Сервер будет на `http://localhost:5000`

## Без Docker

Просто используйте локальный MongoDB или MongoDB Atlas (рекомендуется для начинающих)

Подробнее: [QUICK_START.md](../QUICK_START.md)
