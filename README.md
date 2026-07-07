# My Anza

A modern, secure social platform built for trusted interactions and real communities. This monorepo contains the full-stack application:

| Package | Description | Path |
|---------|-------------|------|
| **anza-backend** | GraphQL API server | [`./anza-backend`](./anza-backend) |
| **anza-webapp** | Next.js web application | [`./anza-webapp`](./anza-webapp) |

---

## Project Overview

### Backend — [`anza-backend`](./anza-backend)

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js + TypeScript (CommonJS) |
| HTTP Server | Express.js |
| API | Apollo GraphQL Server v4 (dual schema: `/graphql` + `/dashboard/graphql`) |
| Database | PostgreSQL via Prisma ORM |
| Cache / Sessions / PubSub | Redis (ioredis) |
| Job Queue | BullMQ (Redis-backed) |
| Search / Logging | Elasticsearch + Winston |
| Real-time | GraphQL-WS subscriptions + Socket.IO (Redis adapter) |
| Auth | JWT in HttpOnly cookies, express-session (Redis store), CSRF |
| File Uploads | graphql-upload + multer + sharp |
| Push Notifications | web-push |
| Deployment | Docker (multi-stage), Docker Compose |

### Frontend — [`anza-webapp`](./anza-webapp)

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router, standalone output) |
| UI | React 19, Tailwind CSS 4 |
| Language | TypeScript 5 |
| API Client | Apollo Client 4 (GraphQL + Subscriptions + Upload) |
| State | Redux Toolkit + Redux Persist |
| Real-time | Socket.IO Client + graphql-ws |
| Push Notifications | Web Push API + Service Worker |
| Deployment | Docker (multi-stage), Docker Compose |

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     My Anza Platform                     │
├──────────────────────┬──────────────────────────────────┤
│     anza-webapp      │         anza-backend              │
│    (Next.js 16)      │     (Express + GraphQL)           │
│                      │                                   │
│  ┌──────────────┐   │   ┌───────────────────────────┐   │
│  │  App Router   │   │   │  /graphql (App Schema)    │   │
│  │  Middleware   │───┼──▶│  /dashboard/graphql       │   │
│  │  Apollo       │   │   │  /socket.io               │   │
│  │  Socket.IO    │   │   │  /health                  │   │
│  └──────────────┘   │   └───────────┬───────────────┘   │
│                      │               │                    │
│                      │   ┌───────────┴───────────────┐   │
│                      │   │       PostgreSQL           │   │
│                      │   │       Redis                │   │
│                      │   │       Elasticsearch        │   │
│                      │   │       BullMQ Workers       │   │
│                      │   └───────────────────────────┘   │
└──────────────────────┴──────────────────────────────────┘
```

- The frontend communicates with the backend exclusively through GraphQL (queries, mutations, subscriptions) and Socket.IO for presence/chat.
- Both apps are independently deployable via Docker containers.
- The backend exposes two API endpoints: `/graphql` for the main app and `/dashboard/graphql` for the admin dashboard.

---

## Getting Started

### Prerequisites

- **Node.js** 20+
- **npm**
- **PostgreSQL** (running instance)
- **Redis** (running instance)
- **Elasticsearch** (optional, for search and logging)

### 1. Backend Setup

```bash
cd anza-backend

# Install dependencies
npm install

# Copy environment file and configure
cp .env.dev .env
# Edit .env with your DATABASE_URL, REDIS_URL, etc.

# Run database migrations
npx prisma migrate deploy

# Generate Prisma client
npx prisma generate

# (Optional) Seed the database
npm run seed

# Start development server
npm run dev
```

The backend runs at [http://localhost:4000/graphql](http://localhost:4000/graphql).

### 2. Frontend Setup

```bash
cd anza-webapp

# Install dependencies
npm install

# Copy environment file
cp .env.dev .env.local
# Set NEXT_PUBLIC_API_URL to point to the backend

# Start development server
npm run dev
```

The frontend runs at [http://localhost:3000](http://localhost:3000).

---

## Environment Variables

### Backend (`anza-backend/.env`)

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `4000` |
| `DATABASE_URL` | PostgreSQL connection string | — |
| `REDIS_URL` | Redis connection string | — |
| `ELASTICSEARCH_URL` | Elasticsearch URL | `http://localhost:9200` |
| `SESSION_SECRET` | Express session secret | — |
| `JWT_SECRET` | JWT signing secret | — |
| `ALLOWED_ORIGINS` | Additional CORS origins (comma-separated) | — |

### Frontend (`anza-webapp/.env.local`)

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_API_URL` | Backend GraphQL API URL |
| `NEXT_PUBLIC_WS_URL` | WebSocket URL for subscriptions |
| `NEXT_PUBLIC_APP_URL` | Frontend app URL |
| `NEXT_PUBLIC_SOCKET_URL` | Socket.IO server URL |
| `NEXT_PUBLIC_VERSION` | App version string |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | VAPID key for push notifications |

---

## Docker

Each app has its own Dockerfile and docker-compose.yml for independent deployment.

### Backend

```bash
cd anza-backend
docker build -t anza-backend:latest .
docker-compose up -d
```

### Frontend

```bash
cd anza-webapp
docker build -t anza-webapp:latest .
docker-compose up -d
```

Both use multi-stage builds: a builder stage for compiling, and a production stage with only runtime dependencies running as a non-root user.

---

## Key Features

- **User Accounts** — Registration, login, email verification, account recovery
- **Identity Verification** — Document upload (CNIC, passport, driving license), face matching, verification sessions
- **Social Feed** — Posts with rich media (images with multiple sizes, hashtags, mentions), reposts, likes, comments
- **Real-time Chat** — One-to-one and group messaging with attachments, audio messages, read receipts
- **Company Profiles** — Company registration with document verification, employee management
- **Follow System** — Bidirectional follows between users, companies, and hashtags
- **Notifications** — In-app and push notifications with granular preference controls per notification type
- **Content Moderation** — Post, comment, user, and company reporting with categories and subcategories
- **Bookmarks** — Save posts into collections
- **Role-Based Access Control** — Admin dashboard with RBAC roles and permissions
- **Trending Topics** — Hashtag following and trending computation
- **Search** — Full-text search via Elasticsearch
- **Security** — CSRF protection, rate limiting, device tracking, suspicious session detection, trusted devices

---

## Scripts Quick Reference

### Backend

| Script | Description |
|--------|-------------|
| `npm run dev` | Start dev server with hot reload and debugger |
| `npm run build` | Compile TypeScript |
| `npm start` | Run compiled production server |
| `npm run seed` | Seed the database |
| `npm run es:setup` | Set up Elasticsearch indices |

### Frontend

| Script | Description |
|--------|-------------|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Build for production |
| `npm start` | Start production server |
| `npm run lint` | Run ESLint |

---

## License

ISC
