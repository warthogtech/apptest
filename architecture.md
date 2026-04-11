# Architecture

## Overview

SaaS Counter is a full-stack web application that demonstrates production-grade architectural patterns in a minimal, readable codebase. It implements a per-user accumulating counter with full history, backed by PostgreSQL, served through a Next.js API layer, and wired together with an event-driven background processing system.

The application is intentionally simple in features but deliberately complete in architecture — it serves as a foundation that can be extended into a real SaaS product.

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         Browser                             │
│                                                             │
│  localStorage (userId)    React State (total, history)      │
│          │                         ▲                        │
│          └──────────┬──────────────┘                        │
│                     │ HTTP fetch                            │
└─────────────────────┼───────────────────────────────────────┘
                      │
┌─────────────────────┼───────────────────────────────────────┐
│               Next.js Server (Node.js)                      │
│                     │                                       │
│          ┌──────────▼──────────┐                            │
│          │     API Routes      │                            │
│          │  /api/add           │                            │
│          │  /api/total         │                            │
│          │  /api/history       │                            │
│          │  /api/reset         │                            │
│          └──────┬──────┬───────┘                            │
│                 │      │                                     │
│        Prisma   │      │ eventBus.emit()                    │
│        ORM      │      │                                     │
│                 │   ┌──▼──────────────┐                     │
│                 │   │   Event Bus     │                     │
│                 │   │  (EventEmitter) │                     │
│                 │   └──┬─────────────┘                     │
│                 │      │                                     │
│                 │   ┌──▼──────────────┐                     │
│                 │   │    Handlers     │  ← Background Jobs  │
│                 │   │  (async, ~500ms)│                     │
│                 │   └─────────────────┘                     │
│                 │                                            │
└─────────────────┼────────────────────────────────────────────┘
                  │
┌─────────────────┼───────────────────────────────────────────┐
│                 │         PostgreSQL                         │
│          ┌──────▼──────────────────────┐                    │
│          │   users  │ counters │history │                   │
│          └─────────────────────────────┘                    │
└─────────────────────────────────────────────────────────────┘
```

---

## Layers

### 1. Frontend — `src/app/page.tsx`

A single React client component (`"use client"`). There is no server-side rendering for this page — it hydrates on the client, reads the userId from `localStorage`, then fetches data from the API.

**User identity** is simulated without authentication: on first load, `crypto.randomUUID()` generates a UUID that is stored in `localStorage` under the key `app_test_user_id`. This UUID is sent as `userId` in every API call. Opening a different browser or clearing storage creates a new independent user, simulating multi-tenancy.

**State:**

| State variable | Purpose |
|---|---|
| `userId` | Identity string sourced from localStorage |
| `number` | Controlled input value |
| `total` | Current accumulated total for the user |
| `history` | Array of past submissions (`id`, `value`, `createdAt`) |
| `loading` | Disables inputs during in-flight requests |

**Data flow on "Add":**
1. `handleAdd()` POSTs `{ userId, number }` to `/api/add`
2. Response returns `{ total }` → updates `total` state immediately
3. `fetchData()` is called to re-fetch the full history list

**Data flow on "Reset":**
1. `handleReset()` POSTs `{ userId }` to `/api/reset`
2. On success, local state is cleared to `total=0`, `history=[]` (no re-fetch needed)

---

### 2. API Routes — `src/app/api/*/route.ts`

Four Next.js Route Handlers, each in their own directory per the App Router convention. All use `NextRequest`/`NextResponse`.

#### `POST /api/add`

The core write path. Executes three database operations and emits an event:

1. **Upsert user** — ensures a `users` row exists for the given `userId` (idempotent, safe for first-time users)
2. **Transaction** — atomically:
   - Upserts the `counters` row: creates with `total = value` if new, or increments `total` by `value` if existing
   - Inserts a new `history` row with the raw value and a server-generated timestamp
3. **Event emit** — fires `"number:added"` on the event bus with `{ userId, value, newTotal }`
4. Returns `{ total: counter.total }`

The transaction prevents a race condition where two concurrent requests could both read the same total and write conflicting updates. Prisma's `$transaction` wraps both writes in a single PostgreSQL transaction.

#### `GET /api/total`

Read-only. Reads `userId` from the query string, queries the `counters` table, returns `{ total: 0 }` if no row exists yet (first-time user who hasn't added anything).

#### `GET /api/history`

Read-only. Returns all `history` rows for the user, ordered by `createdAt DESC` (newest first).

#### `POST /api/reset`

Destructive write. Executes a transaction that:
1. Sets `counters.total = 0` for the user (via `updateMany`)
2. Deletes all `history` rows for the user (via `deleteMany`)

Then emits `"counter:reset"` on the event bus. Returns `{ total: 0 }`.

---

### 3. Database Layer — Prisma + PostgreSQL

#### Schema (`prisma/schema.prisma`)

```
User (id: String PK)
  │
  ├── Counter (id: Int PK, user_id: String FK unique, total: Int)
  │
  └── History (id: Int PK, user_id: String FK, value: Int, created_at: Timestamp)
```

- `User` is created on first `POST /api/add`, keyed by the browser-generated UUID
- `Counter` has a one-to-one relationship with `User` (`user_id` is unique)
- `History` has a one-to-many relationship with `User` — one user, many historical entries

#### Prisma Client (`src/lib/prisma.ts`)

Uses the **singleton pattern** to avoid exhausting database connections during Next.js hot reload in development. In production, a single `PrismaClient` instance is created. In development, the instance is stored on `globalThis` so it survives module re-evaluation.

Prisma v6 requires an explicit **driver adapter**. This project uses `@prisma/adapter-pg` (the official PostgreSQL adapter), which wraps the `pg` Node.js driver. The connection string is read from the `DATABASE_URL` environment variable.

```ts
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
return new PrismaClient({ adapter });
```

---

### 4. Event-Driven Background Processing

This layer demonstrates the **observer pattern** — API routes publish events without knowing or caring what happens next. Handlers subscribe and react asynchronously.

#### Event Bus (`src/lib/eventBus.ts`)

A singleton Node.js `EventEmitter`. Same global singleton pattern as Prisma — stored on `globalThis` to survive hot reloads in development.

Two typed events are defined:

```ts
interface AppEvents {
  "number:added": { userId: string; value: number; newTotal: number };
  "counter:reset": { userId: string };
}
```

#### Handlers (`src/lib/handlers.ts`)

`registerHandlers()` attaches listeners to the event bus. A `registered` guard prevents duplicate listener registration across hot reloads.

| Event | Handler behavior |
|---|---|
| `"number:added"` | After 500ms delay, logs a simulated notification: `[BackgroundJob] Notification: user X added Y, new total: Z` |
| `"counter:reset"` | After 500ms delay, logs a simulated audit entry: `[BackgroundJob] Audit: user X reset their counter` |

The 500ms `setTimeout` simulates real-world async work (e.g. sending an email, calling a webhook, writing to an audit log service). The API route returns its HTTP response immediately — the handlers run independently after the response is sent.

`registerHandlers()` is called at the top level of each API route module that needs it (`/api/add` and `/api/reset`). This is a side-effect import pattern — it ensures listeners are registered the first time the module is loaded, without requiring a separate initialization step.

**Extension point:** to add a new side effect (e.g. send a Slack message, log to an analytics service), add a new `eventBus.on(...)` call in `handlers.ts`. No API route code changes needed.

---

## Key Design Decisions

### Prisma transactions for data consistency

Both `/api/add` and `/api/reset` wrap their multi-table writes in `prisma.$transaction()`. This ensures:
- Counter increment and history insert are atomic — if one fails, both are rolled back
- Counter reset and history delete are atomic — no partial states

### Singleton pattern for stateful singletons

Both `PrismaClient` and `EventEmitter` use the same `globalThis` caching pattern. Without this, Next.js hot reload in development would create new instances on every file change, exhausting database connections and losing event listeners.

### No authentication

User identity is a browser-generated UUID in `localStorage`. This is intentional — it keeps the codebase focused on data flow and architecture rather than auth mechanics. The multi-tenant data model (every query is scoped by `userId`) is fully compatible with a real auth system; replacing localStorage UUID with a JWT claim is a drop-in change.

### In-process event bus vs. external queue

Using Node.js `EventEmitter` means the event bus is in-process and in-memory. This is appropriate for a development/demonstration system. For production at scale, the `eventBus.emit()` calls in the API routes would be replaced with publishes to an external queue (e.g. BullMQ + Redis, SQS, or Pub/Sub) while the handler interface remains unchanged.

---

## Data Flow: End-to-End Example

User enters `5` and clicks **Add**:

```
Browser
  └─ POST /api/add { userId: "abc-123", number: 5 }

API Route (/api/add)
  ├─ prisma.user.upsert({ id: "abc-123" })          → ensures user row exists
  ├─ prisma.$transaction([
  │    counter.upsert → total: 0 + 5 = 5            → writes counters row
  │    history.create → value: 5, created_at: now   → writes history row
  │  ])
  ├─ eventBus.emit("number:added", { userId, value: 5, newTotal: 5 })
  └─ return { total: 5 }                             → HTTP 200

Event Bus
  └─ fires "number:added" listener

Handler (async, ~500ms later)
  └─ console.log("[BackgroundJob] Notification: user abc-123 added 5, new total: 5")

Browser
  ├─ sets total state → 5
  └─ GET /api/history?userId=abc-123 → re-renders history list
```

---

## File Reference

| File | Role |
|---|---|
| `src/app/page.tsx` | Frontend UI — client component, localStorage identity, fetch calls |
| `src/app/api/add/route.ts` | POST handler — upsert user, transaction, event emit |
| `src/app/api/total/route.ts` | GET handler — read current total |
| `src/app/api/history/route.ts` | GET handler — read ordered history |
| `src/app/api/reset/route.ts` | POST handler — transaction reset, event emit |
| `src/lib/prisma.ts` | Prisma client singleton with PrismaPg adapter |
| `src/lib/eventBus.ts` | EventEmitter singleton with typed event interface |
| `src/lib/handlers.ts` | Background job listeners, registered once per process |
| `prisma/schema.prisma` | Database schema — User, Counter, History models |
| `prisma/migrations/` | SQL migration files generated by `prisma migrate dev` |
| `prisma.config.ts` | Prisma v6 config — schema path, migrations path, datasource URL |
| `.env` | Environment variables — `DATABASE_URL` |
