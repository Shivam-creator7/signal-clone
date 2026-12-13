# Signal Clone

A Signal-inspired desktop messenger built with **Next.js (TypeScript)**, **FastAPI**, **SQLite**, and **WebSockets** for the Scaler full-stack assignment.

**[Live Demo (Vercel)](https://signal-clone-shivam.vercel.app)** · **[API Health (Railway)](https://api-production-aeb90c8b.up.railway.app/health)** · [Requirements & Audit](docs/REQUIREMENTS_AUDIT.md) · [Deployment Guide](docs/DEPLOYMENT.md) · [SQLite Schema](docs/schema.sql)

> **Demo Notice:** No real SMS is sent and there is **no end-to-end encryption** or connection to Signal's servers. The mock verification code is `123456` for all accounts, and messages are stored in plaintext SQLite. Use fictional data only.

---

## Try It in 30 Seconds

1. Open the **[Live Demo](https://signal-clone-shivam.vercel.app)** in a normal browser window and sign in as **Asha** (`+15550000001`, code `123456`).
2. Open a private/incognito window and sign in as **Ravi** (`+15550000002`, code `123456`) to test real-time messaging, receipts, typing, replies, reactions, and attachments.

![Signal Clone in dark mode with an incoming message](docs/incoming.png)

<details>
<summary>More screenshots</summary>

- [Empty chat](docs/empty-chat.png) · [Group conversation](docs/desktop.png) · [Smaller desktop](docs/direct.png)
- [Choose members](docs/choose.png) · [Name a group](docs/name.png) · [Invitations](docs/receipt.png) · [Group settings](docs/drawer.png)
- [Contact card](docs/contact-card.png) · [After leaving](docs/left.png) · [Group updates](docs/left-expanded.png)
- [Sidebar min (120 px)](docs/sidebar-min.png) · [Sidebar max (475 px)](docs/sidebar-max.png)

</details>

---

## Features

### Core Messaging & Accounts
- **Phone Auth & Sessions:** Registration/login with E.164 phone normalization, HMAC-protected mock OTP (`123456`), in-memory 15-minute access JWT, and 7-day `HttpOnly` refresh cookie.
- **Profiles & Contacts:** Display name, about bio, **profile photo upload** (PNG/JPEG/WebP up to 256 KB) or 8 avatar colors, directional contact book, and user search by name or phone.
- **Real-Time Direct & Group Chat:** WebSocket delivery with live presence (`Online` / `Last seen`), animated typing indicators, local-timezone timestamps, and delivery/read checkmarks (`Sent` → `Delivered` → `Read`).
- **Group Administration:** Create groups (1–50 invitees), invite/request-to-join links with admin approval, edit group name/description/avatar, add/remove members, leave groups (with automatic admin succession), and **disappearing messages** timers.
- **Resilient Sync:** Idempotent `client_message_id` sends with retry, sequence-cursor pagination (`before`/`after`), offline reconnect banner with jittered backoff, and gap recovery.

### Messaging Experience & Signal Desktop UX
- **Quoted Replies:** Hover a message to reply with a quoted preview; click a quote to jump to and highlight the original message.
- **Emoji Reactions:** Quick 6-emoji reaction bar (`❤️`, `👍`, `👎`, `😂`, `😮`, `😢`) synced live across participants.
- **File & Image Attachments:** Attach files up to 1 MB with optional captions; PNG/JPEG/WebP images preview inline and expand in a modal, and non-image files download safely.
- **Message Actions (`⋯`):** **Reply**, **Edit** (shows `Edited` label), **Copy text**, **Info** (sent/edited timestamps and delivery/read counts), and **Delete** (`Delete for me` or `Delete for everyone`).
- **Conversation Right-Click Menu:** **Mark as unread / read**, **Pin / Unpin chat**, **Mute notifications** (`1 hour`, `8 hours`, `1 day`, `7 days`, `Always`), **Archive / Unarchive**, and **Delete**.
- **Desktop Layout & Shortcuts:** Collapsible navigation rail (`☰`), draggable/keyboard-resizable sidebar (`120–475 px`, compact avatar mode `< 265 px`), **Dark / Light / System** theme in **Settings → Appearance**, `Ctrl+K` / `Cmd+K` for search, `ArrowUp` to edit your last message, and `Escape` to cancel/close.

### Permitted Placeholders (**Coming soon**)
Calls, Stories, Video/Voice calls, Voice messages, and Desktop notification preferences are intentionally disabled and labeled **Coming soon**.

---

## Run Locally

Verified on Windows with **Python 3.13.1** and **Node 24.11.1**. Defaults work out of the box without copying `.env` files (for custom overrides, copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env.local`).

### 1. Start the Backend API (port `8011`)

```powershell
Set-Location backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m app.seed.seed_data
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8011 --reload --no-access-log
```

- Health check: http://localhost:8011/health · Swagger docs: http://localhost:8011/docs
- Run with **one worker** (`ConnectionManager` and live presence are process-local).
- `seed_data` is idempotent and seeds 8 users, 6 direct chats, 2 groups, and 33 messages.

### 2. Start the Frontend Web App (port `3011`)

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open http://localhost:3011 (use `localhost` consistently so origin checks and refresh cookies match).

*(On macOS/Linux, use `python3`, `.venv/bin/python`, and `npm`.)*

### Demo Accounts (OTP: `123456`)

| User | Phone Number | User | Phone Number |
|---|---|---|---|
| Asha Mehta | `+15550000001` | Zoya Ali | `+15550000005` |
| Ravi Kapoor | `+15550000002` | Leo Miller | `+15550000006` |
| Maya Chen | `+15550000003` | Nina Roy | `+15550000007` |
| Daniel Park | `+15550000004` | Sam Ellis | `+15550000008` |

---

## Architecture Overview

```mermaid
flowchart LR
  Browser["Next.js 16 + React 19<br/>(Fetch + WebSocket)"]
  Proxy["Vercel / Next.js Origin<br/>(Port 3011)"]
  API["FastAPI Single Worker<br/>(REST + /ws + Expiry Sweep)"]
  DB[("SQLite (WAL Mode)<br/>11 Tables")]

  Browser -->|HTTPS / WSS| Proxy
  Proxy -->|/api/* & /ws| API
  API -->|SQLAlchemy + BEGIN IMMEDIATE| DB
```

- **Why REST for sends + WebSocket for events?** Messages are persisted transactionally via `POST /api/conversations/{id}/messages` with a client-generated UUID (`client_message_id`). Retrying a failed send returns the existing row (or `409` if the payload changed). After commit, FastAPI broadcasts `message.new` over `/ws`.
- **How do receipts stay accurate?** Delivery (`POST .../delivered`) and reading (`POST .../read`) are tracked per-recipient in `message_receipts` and advance the participant's `last_read_sequence` watermark in one transaction. Group messages show `READ` only when all original recipients have read them.
- **How does offline recovery work?** When the socket reconnects (with jittered backoff up to ~15s), the client fetches conversation summaries and recovers missed messages via exclusive sequence cursor (`?after=...`), queuing live socket events during the fetch and deduplicating by message UUID.
- **How is disappearing messages handled?** A background loop (`expiry.py`) sweeps expired messages every second, replaces content with `[expired]`, clears attachments/reactions, and emits `message.expired` while keeping the `sequence` and `client_message_id` tombstone.

### Project Structure

```text
backend/
  app/
    main.py                  FastAPI lifespan, CORS, health, error handlers & expiry task
    core/                    config, JWT/HMAC security, origin & auth dependencies
    db/                      SQLite WAL engine, BEGIN IMMEDIATE write lock, auto-migrations
    models/                  11 SQLAlchemy tables
    schemas/                 Pydantic v2 request/event validation
    repositories/            SQLAlchemy queries
    services/                auth, users, conversations, messages, groups, presence, expiry
    api/routes/              /api/auth, /users, /contacts, /conversations, /groups
    websocket/               /ws endpoint, event handlers, ConnectionManager
    seed/                    idempotent demo data
  tests/                     pytest API, WebSocket, durability & browser server fixture
frontend/
  src/
    app/                     Next.js App Router ((auth) & (main) routes, styles)
    components/              auth, layout, chat, conversations, contacts, groups, settings, shared
    contexts/                AuthContext & WebSocketContext
    hooks/                   useConversations, useMessages, useTyping, usePresence, useSearch
    services/                typed Fetch client (token refresh) & WebSocket client
    types/                   TypeScript API & WebSocket contracts
  tests/                     Playwright E2E specs (chat, context-menu, desktop, recovery)
docs/                        REQUIREMENTS_AUDIT.md, DEPLOYMENT.md, schema.sql, screenshots
```

---

## Database Schema (11 Tables)

Source of truth: SQLAlchemy models in [`backend/app/models/`](backend/app/models) · DDL snapshot: [`docs/schema.sql`](docs/schema.sql).

| Table | Purpose & Key Invariants |
|---|---|
| `users` | Unique normalized phone, display name, avatar color or base64 photo (`avatar_url`), about, `last_seen_at`. |
| `otp_verifications` | Purpose (`REGISTER`/`LOGIN`), HMAC OTP hash, 5-min expiry, max 5 attempts. |
| `user_sessions` | Refresh token SHA-256 hash, expiry, and revocation timestamp. |
| `contacts` | Directed `(owner_id, contact_user_id)` pairs; self-contact forbidden. |
| `conversations` | `DIRECT` (unique sorted `direct_key`) or `GROUP` (`direct_key = NULL`), `last_message_at`. |
| `conversation_participants` | Role (`ADMIN`/`MEMBER`), `last_read_sequence`, `marked_unread`, `pinned_at`, `muted_until`, `archived_at`, `deleted_at`, `cleared_before_sequence`. |
| `group_details` | Name, description, avatar color, disappearing `timer`, invite permissions, optional `join_key`. |
| `group_invitations` | Pending group invitations and join-link requests. |
| `messages` | Autoincrement `sequence` PK, unique public UUID `id`, unique `(sender_id, client_message_id)`, `reply_to_id`, `reactions` (JSON), `attachment` (JSON), `edited_at`, `expires_at`, `deleted_at`. |
| `message_receipts` | Per-recipient `delivered_at` and `read_at` timestamps (`read_at` implies `delivered_at`). |
| `hidden_messages` | Per-user `(user_id, message_id)` records for `Delete for me`. |

---

## API & WebSocket Reference

All REST routes below are prefixed with `/api` and require a `Bearer` access token (except `/auth/*` login/register/verify/refresh and root `/health`).

| Area | Endpoints |
|---|---|
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/verify-otp`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` |
| **Users & Contacts** | `GET/PATCH /users/me`, `GET /users/search?q=`, `GET /users/{id}`, `GET/POST /contacts`, `DELETE /contacts/{user_id}` |
| **Conversations** | `GET /conversations?q=`, `POST /conversations/direct`, `GET /conversations/{id}`, `PATCH /conversations/{id}/state`, `DELETE /conversations/{id}` |
| **Messages** | `GET/POST /conversations/{id}/messages`, `PATCH/DELETE /conversations/{id}/messages/{mid}`, `POST .../reaction`, `GET .../attachment`, `GET /conversations/search/messages?q=` |
| **Receipts** | `POST /conversations/{id}/delivered`, `POST /conversations/{id}/read` |
| **Groups** | `POST /groups`, `GET/PATCH /groups/{id}`, `GET/POST /groups/{id}/members`, `DELETE /groups/{id}/members/{user_id}`, `GET /groups/invitations`, `POST /groups/requests`, `POST /groups/{id}/batch`, `POST/DELETE /groups/{id}/invitations/{user_id}` |
| **Health** | `GET /health` (root) |

- **WebSocket (`/ws?token=...`)**:
  - **Client → Server:** `typing.start`, `typing.stop`, `presence.ping`, `message.delivered`, `message.read`
  - **Server → Client:** `ready`, `message.new`, `message.updated`, `message.deleted`, `message.expired`, `message.reactions`, `message.status`, `typing.update`, `presence.update`, `presence.pong`, `group.updated`, `group.revoked`, `conversation.updated`, `invitations.updated`, `groups.changed`, `error`

---

## Verification

Stop any running local servers on ports `8011` and `3011` before running Playwright (Playwright starts its own isolated production frontend and temporary seeded backend).

```powershell
# Backend (from backend/)
Set-Location backend
.\.venv\Scripts\python.exe -m pytest tests -q --tb=short
.\.venv\Scripts\python.exe -m ruff check app tests
.\.venv\Scripts\python.exe -m ruff format --check app tests

# Frontend (from frontend/)
Set-Location ..\frontend
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
$env:PW_CHANNEL = "chrome"
npm.cmd test
```
