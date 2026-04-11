# SaaS Counter

A minimal full-stack SaaS-style web application built with Next.js (App Router), PostgreSQL, and Prisma. Demonstrates multi-user data modeling, API design, database persistence, and event-driven background processing.

## Architecture

```
Frontend (React)  -->  API Routes (Next.js)  -->  PostgreSQL (Prisma ORM)
                                |
                          Event Bus (EventEmitter)
                                |
                       Background Handlers
```

- **Frontend**: Single-page client component with number input, running total, and history
- **API Routes**: RESTful endpoints for add, total, history, and reset operations
- **Event Bus**: Decoupled event-driven architecture using Node.js EventEmitter
- **Background Handlers**: Async listeners that simulate notifications and audit logging
- **Database**: PostgreSQL with Prisma ORM, using transactions for data consistency

## Prerequisites

- **Node.js** >= 18
- **PostgreSQL** >= 14 running locally

## To run it

### 1. Install dependencies

```bash
npm install
```

### 2. Set up PostgreSQL

Install PostgreSQL if you don't have it (macOS):

```bash
brew install postgresql@17
brew services start postgresql@17
```

You may need to restart your terminal or run `eval "$(brew shellenv)"` for `psql` to be available.

Create the database:

```bash
createdb app_test
```

> **Note:** Homebrew PostgreSQL uses your macOS username as the default role (not `postgres`). If you installed PostgreSQL differently, you may need `psql -U postgres -c "CREATE DATABASE app_test;"` instead.

If your PostgreSQL connection differs from the default, update the `.env` file:

```env
DATABASE_URL="postgresql://<user>@<host>:<port>/app_test"
```

The default assumes Homebrew on macOS: `postgresql://$(whoami)@localhost:5432/app_test`.

### 3. Run database migrations

This creates the `User`, `Counter`, and `History` tables:

```bash
npx prisma migrate dev --name init
```

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Use the app

- A random user ID is generated and stored in your browser's localStorage
- Enter a number and click **Add** to increment your total
- Click **Reset** to clear your total and history
- Open an incognito/private window to simulate a second user with independent data
- Watch the terminal for background job logs:
  ```
  [BackgroundJob] Notification: user abc123 added 5, new total: 15
  [BackgroundJob] Audit: user abc123 reset their counter
  ```

## API Endpoints

| Method | Endpoint        | Body / Params          | Description                    |
|--------|-----------------|------------------------|--------------------------------|
| POST   | `/api/add`      | `{ userId, number }`   | Add a number to the user total |
| GET    | `/api/total`    | `?userId=<id>`         | Get the current total          |
| GET    | `/api/history`  | `?userId=<id>`         | Get the history of additions   |
| POST   | `/api/reset`    | `{ userId }`           | Reset total and clear history  |

## Database Schema

| Table      | Columns                                    |
|------------|--------------------------------------------|
| `User`     | `id` (string, PK)                          |
| `counters` | `id`, `user_id` (FK, unique), `total`      |
| `history`  | `id`, `user_id` (FK), `value`, `created_at`|

## Project Structure

```
src/
├── app/
│   ├── page.tsx                 # Frontend UI (client component)
│   ├── layout.tsx               # Root layout
│   └── api/
│       ├── add/route.ts         # POST /api/add
│       ├── total/route.ts       # GET /api/total
│       ├── history/route.ts     # GET /api/history
│       └── reset/route.ts       # POST /api/reset
├── lib/
│   ├── prisma.ts                # Prisma client singleton
│   ├── eventBus.ts              # Event emitter singleton
│   └── handlers.ts              # Background job event handlers
├── generated/prisma/            # Auto-generated Prisma client
prisma/
├── schema.prisma                # Database schema
├── migrations/                  # Migration files (after first migrate)
```
