# Signal Clone

**[Open the live demo](https://signal-clone-shivam.vercel.app)** · [API health](https://api-production-aeb90c8b.up.railway.app/health)

Sign in as Asha with `+15550000001` and code `123456`. Open a private window and sign in as Ravi with `+15550000002` and the same code to try live messaging. Use fictional data only.

A Signal-inspired desktop messenger built for the Scaler full-stack assignment. Use two separate browser profiles to try a live conversation, or sign in as Asha to explore the seeded group chats.

**Demo accounts only.** The six-digit code is public. Anyone with a demo number can sign in as that account. No SMS is sent. Messages are stored in plaintext in SQLite. There is no Signal Protocol, end-to-end encryption or connection to Signal's network. Use fictional data.

[Requirements and test evidence](docs/REQUIREMENTS_AUDIT.md) · [Deployment guide](docs/DEPLOYMENT.md) · [Schema](docs/schema.sql)

![Signal Clone in dark mode with an incoming message](docs/incoming.png)

[Empty chat](docs/empty-chat.png) · [Group conversation](docs/desktop.png) · [Smaller desktop](docs/direct.png)

[Choose members](docs/choose.png) · [Name a group](docs/name.png) · [Invitations](docs/receipt.png) · [Group settings](docs/drawer.png) · [Contact card](docs/contact-card.png) · [After leaving](docs/left.png) · [Group updates](docs/left-expanded.png)

Drag the divider at the right edge of Chats to resize the list from [120 px](docs/sidebar-min.png) to [475 px](docs/sidebar-max.png). Narrow windows reserve 360 px for the conversation. Below 265 px the list shows avatars and unread counts. Widen it to restore search and previews. Double-click the divider to reset. With the divider focused, use the arrow keys, Home, End or Enter.

Use **☰** to hide or show the tabs. Open **⋯** beside Chats for **Contacts**, **Profile**, **Settings** and **Full screen**. The gear opens Settings. Start a conversation with the compose icon beside Chats. Press Enter to send or Shift+Enter for a new line. On touch devices and narrow screens, typing also reveals **Send**. The smile button inserts emoji. The sidebar searches chats, contacts and stored messages. Click a message result to jump to its highlighted bubble. Use the magnifier in the conversation header to limit the search to that chat. The × next to its avatar or Escape returns to all chats. Scroll up for older history and the contact card. The card counts groups where both people are active. Saved contacts carry an address book icon. Contact names are self-reported.

The app opens in dark mode. It uses an original mark and browser full screen. Calls, stories and voice messages are disabled and labeled **Coming soon**. Chat includes quoted replies, six quick emoji reactions, and image or file attachments. Message requests, blocking and reporting are not implemented.

Hover over a message to reply, react or copy its text. Click a quote to jump to its original message. Click your reaction again to remove it. Use the composer’s plus button to attach one file up to 1 MB, optionally adding a caption. PNG, JPEG and WebP images support previews. Other files download without executing in the page. Attachments are stored in SQLite on the persistent Railway volume and require access to the conversation. Expiring messages clear their attachment data. The 1 MB limit is a demo storage constraint.

## Run locally

Verified on Windows with Python 3.13.1, Node 24.11.1 and npm 11.6.2. Use two PowerShell terminals in the project root. Local defaults work without copying the environment files. For overrides, copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env.local` first. Restart the affected server after changing configuration.

### 1. Start the API

```powershell
Set-Location backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m app.seed.seed_data
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8011 --reload --no-access-log
```

The database is `backend/signal_clone.db` when started here. The seed runs in a transaction. It skips an existing demo installation and refuses to overwrite other accounts using the reserved numbers. It creates 8 users, 6 direct chats, 2 groups and 33 messages. For a new demo database, select another `DATABASE_URL` and seed it. Preserve existing files.

Check [health](http://localhost:8011/health) and [interactive API documentation](http://localhost:8011/docs). Run a single API worker. The development signing key is random on each start unless `SECRET_KEY` is set. Restarting invalidates outstanding challenges and access tokens. Valid refresh cookies can still restore sessions.

### 2. Start the web app

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open [Signal Clone on localhost](http://localhost:3011). Use `localhost` consistently in the browser. The exact frontend origin is checked for cookie requests and WebSockets. The default ports 3000 and 8000 were already in use on the development machine. Signal Clone uses 3011 and 8011. To run the production build locally, use `npm.cmd run build` followed by `npm.cmd start` in place of the dev server.

On macOS or Linux use `python3 -m venv .venv`, `.venv/bin/python` instead of the Windows Python path and `npm` instead of `npm.cmd`. Only the Windows setup was executed here.

## Five-minute demo

1. In a normal browser choose **Asha**. In an incognito window choose **Ravi**. Verify both with `123456`. For a third participant use a different browser profile with Maya’s number. Tabs in a single profile share a refresh cookie.
2. In Asha's chats, try the unread filter and search for Ravi. Send a message while Ravi has a different conversation open. A single check means saved, hollow double checks mean delivered, filled double checks mean read. Open the conversation as Ravi, then type a reply. Use Shift+Enter for a line break and Enter to send.
3. Take Ravi offline using browser network controls. Send another message from Asha and restore Ravi’s connection. Watch the reconnect banner, recovered message and receipt. Use Retry after a failed send. The retry keeps the same client ID.
4. Choose **New chat → New group**, select Ravi and Maya, press **Next**, name the group and press **Create**. Accept from each invitee's chat list. For immediate membership, clear the invitation checkbox before creating or adding members. Send a group message. Click the group name or choose **⋯ → Group settings**. Add Zoya, then remove Maya. Check that Maya loses the chat and Ravi cannot administer it. Hover over a group check to see receipt totals.
5. Register a new synthetic number such as `+15550000090`, set a display name and avatar color, add Asha through **⋯ → Contacts** and start a chat. Reload, edit the profile and try signing out. Privacy discloses the demo limits. Notification preferences and appearance are labeled placeholders.

| Seed user | Number | Seed user | Number |
|---|---|---|---|
| Asha Mehta | +15550000001 | Ravi Kapoor | +15550000002 |
| Maya Chen | +15550000003 | Daniel Park | +15550000004 |
| Zoya Ali | +15550000005 | Leo Miller | +15550000006 |
| Nina Roy | +15550000007 | Sam Ellis | +15550000008 |

The mock code is the same for all accounts. If changed, keep `MOCK_OTP` and `NEXT_PUBLIC_DEMO_OTP` in sync. A challenge lasts five minutes, allows five attempts and is replaced by a resend. Issuance is limited to three challenges per phone and twelve requests per client IP per minute.

## Architecture and interview walkthrough

The Next.js App Router frontend uses TypeScript, Tailwind CSS, React hooks and Context. One FastAPI process validates Pydantic requests and uses SQLAlchemy with a local SQLite file. The browser uses Fetch for durable data and a native WebSocket for events.

**What happens when I press Send?** React shows a pending bubble and generates a client UUID. FastAPI resolves the signed-in user from the JWT and checks the stored session. The service acquires a SQLite write lock before checking active membership. It saves the message, one receipt per other active member and the latest activity timestamp together. After commit the API sends a socket event. An identical retry returns the existing message. Reusing the key with different content or a different conversation returns 409.

**How do read receipts stay correct?** The client acknowledges delivery separately. A focused chat marks through the last visible incoming message. The server advances the participant’s sequence watermark and fills first delivery and read timestamps in one transaction. Newer messages stay unread. For groups the check becomes fully read only when all original recipients have read it.

**What if an event is lost?** SQLite holds the history. The client reconnects with jittered backoff up to about 15 seconds, fetches summaries, recovers the active thread by exclusive sequence cursor and refreshes loaded receipts. Events arriving during recovery are merged by UUID. Focus and a 30-second reconciliation cover dropped broadcasts. The browser holds only the selected thread's message history in memory. Closing a thread discards unsent local drafts and failed local bubbles. There is no durable offline outbox.

**What persists?** Auth challenges are HMAC-protected. The access JWT stays in memory for up to 15 minutes. An opaque seven-day refresh token is in an HttpOnly, SameSite=Lax cookie limited to `/api/auth`. SQLite stores its hash. Logout revokes the session and closes its sockets. Presence follows real connections, with the last disconnect updating last-seen time. Typing and live presence are process-local.

### Project structure

```text
backend/
  app/
    main.py                  FastAPI lifespan, CORS, health and errors
    core/                    config, security and request dependencies
    db/                      engine, transactions and base
    models/                  ten SQLAlchemy tables
    schemas/                 Pydantic inputs and socket payloads
    repositories/            database queries
    services/                business rules, transactions and response mapping
    api/routes/              auth, users, contacts, conversations, groups
    websocket/               endpoint, event handlers and connection manager
    seed/                    repeatable demo data
    utils/                   UTC time and UUID helpers
  tests/                     isolated API, socket, persistence and browser fixtures
  requirements.txt
frontend/
  src/
    app/                     layout, routing, (auth), (main), global styles
    components/              auth, layout, chat, conversations, contacts, groups,
                             settings and shared controls
    contexts/                current user and shared socket
    hooks/                   search, presence, typing, conversations and messages
    services/                typed Fetch wrappers and WebSocket client
    types/                   API and event contracts
    utils/                   time formatting, deduplication and receipts
  tests/                     Playwright user flows and recovery regressions
  playwright.config.ts
  package.json, package-lock.json
docs/                        evidence, SQLite DDL and deployment notes
```

### Database

The ORM models are the schema source. [SQLite DDL](docs/schema.sql) is an inspection snapshot. Startup creates missing tables. Existing schema changes require a backup and an explicit migration. Foreign keys, WAL and a five-second busy timeout are enabled. Writes use `BEGIN IMMEDIATE` with one bounded retry on a busy lock. UUIDs identify public entities. UTC timestamps are returned with a Z suffix and formatted locally.

| Table | Main fields and invariants |
|---|---|
| users | Unique normalized phone, display name, initials color in avatar_url, about, last_seen_at. Empty name is reserved for setup. |
| otp_verifications | Phone, purpose, hash, expiry, attempts, verified_at. Registration precedes account creation. |
| user_sessions | User FK, unique refresh hash, expiry and revocation. |
| contacts | Unique directed owner and contact user FKs. No self-contact or automatic reverse entry. |
| conversations | Type, creator, activity. Direct pairs use one sorted unique direct_key. Groups have a null key. |
| conversation_participants | One row per conversation and user. ADMIN or MEMBER, join, leave and last-read position. |
| group_details | Conversation FK as key, name, description, color, message timer, invitation permission and optional join key. |
| group_invitations | Group and user form the key. An empty inviter ID represents a request via a group link. |
| messages | Global autoincrement sequence, unique public UUID, conversation and sender FKs, trimmed text of 1–4000 characters, unique sender and client UUID pair. |
| message_receipts | Unique public message UUID and recipient pair. Reading implies delivery. |

Open **Requests & Invites** in group settings to review requests or revoke an invitation. Enabling a group link allows a signed-in user to request access. Admin approval is required. Pending users cannot read the group. Group chat color is saved in the current browser for each account.

The disappearing message setting applies to new group messages. The countdown begins after all recipients read the message, or at send time when there are no recipients. The running API checks every second and replaces expired text with a tombstone to prevent duplicate sends. This demo does not securely erase backups, screenshots or offline copies.

Direct chats have two active members. A group starts with one admin and 1–50 invited users. When the last admin leaves voluntarily, the longest-standing remaining member becomes admin. If only invitees remain, the first to accept becomes admin. Voluntary departures retain a searchable history through the departure sequence and a snapshot of the group. Open **2 group updates** for details. Trying to send preserves the draft and shows a warning. Admin removal still revokes access entirely. Active members can read stored group history, including material from before joining. Rejoining resets the watermark without manufacturing historical receipts. Removing a contact keeps existing chats.

### HTTP and events

All ordinary routes below use `/api`. Use a bearer token on protected calls. All IDs are UUIDs. Lists wrap results in `items`. The client handles empty 204 responses and a human-readable `detail` on failure.

| Area | Methods and paths |
|---|---|
| Auth | POST `/auth/register`, `/auth/login`, `/auth/verify-otp`, `/auth/refresh`, `/auth/logout`. GET `/auth/me`. |
| People | GET and PATCH `/users/me`. GET `/users/search?q=…` and `/users/{id}`. GET and POST `/contacts`, DELETE `/contacts/{user_id}`. |
| Chats | GET `/conversations?q=…`, POST `/conversations/direct`, GET `/conversations/{id}`. |
| Search | GET `/conversations/search/messages?q=…` accepts optional `conversation_id`, `before` and `limit` (1–100, default 50). Results are newest first. Use the last sequence for the next page. Membership and per-user history limits apply. |
| Messages | GET and POST `/conversations/{id}/messages`. POST `/conversations/{id}/delivered` or `/read`. Use either `before` or `after` and `limit` of 1–100, default 30. Pages are chronological and include `has_more`, `next_before` and `next_after`. |
| Groups | POST `/groups`, GET and PATCH `/groups/{id}`, GET and POST `/groups/{id}/members`, DELETE `/groups/{id}/members/{user_id}`. |
| Invitations | GET `/groups/invitations`, POST `/groups/requests`, POST `/groups/{id}/batch`, and membership decisions via `/groups/{id}/invitations/{user_id}`. |
| Health | GET `/health` at the server root checks SQLite connectivity. |

The socket connects to `/ws` with a short-lived access token query parameter. Do not log query strings. Events carry `event`, `data` and server UTC `sent_at`. The server emits `ready`, `message.new`, `message.status`, `typing.update`, `presence.update`, `presence.pong`, `group.updated`, `group.revoked`, `conversation.updated`, `invitations.updated`, `groups.changed`, `message.expired` and `error`. The browser sends `typing.start`, `typing.stop` and `presence.ping`. The server accepts `message.delivered` and `message.read` aliases through the same services as the REST acknowledgements. Only REST creates messages.

## Verification

Stop the two local servers before browser testing. Playwright starts its own production frontend and temporary seeded API on those ports. It cannot reuse a running app or change your demo database.

```powershell
# From the repository root
backend\.venv\Scripts\python.exe -m pytest backend/tests -q
backend\.venv\Scripts\python.exe -m ruff check backend/app backend/tests
backend\.venv\Scripts\python.exe -m ruff format --check backend/app backend/tests
Set-Location frontend
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
$env:PW_CHANNEL = "chrome"
npm.cmd test
```

For a machine without Chrome, install Playwright Chromium using `npx.cmd playwright install chromium` and leave `PW_CHANNEL` unset. Screenshots are written to `frontend/test-results/` and regenerated each run. See [the audit](docs/REQUIREMENTS_AUDIT.md) for the tested scope and limitations.
