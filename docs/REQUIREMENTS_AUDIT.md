# Scaler assignment audit

The project directory started empty, without Git metadata. Reviewed all four PDF pages and all 22 sections of design version 2.0 before implementation. Page 1 permits FastAPI, SQLite, WebSockets, phone registration and mock verification. Page 2 separates chronological message threads from optional quoted replies. Signal Clone uses original artwork and adapts the desktop layout in section 22.4 to the requested dark theme. No stack conflict. The later contract replaces the message primary key with a sequence, keeps a public UUID, and consolidates read feedback in message.status. Page 4 supplies an effort estimate, no specific deadline.

## Checklist

- [x] Reconcile sources and inspect workspace
- [x] Foundation, SQLite constraints and repeatable seed
- [x] Authentication, contacts, conversations and groups
- [x] Durable sends, sockets, receipts and recovery
- [x] Desktop screens and interactions
- [x] Integration, visual review, production build and documentation
- [x] Public GitHub repository
- [x] Hosted demo and deployed smoke test

## Final evidence · 12 December 2026

The initial workspace contained no application. A1–A28 passed the local checks below. A29 and A30 remain outstanding for an eventual Scaler submission. Public links and deployment were excluded from this delivery at the user's request. The original PDF and design remain unchanged in Downloads.

| ID | PDF page | Requirement | Status | Evidence |
|---|---|---|---|---|
| A1 | 1 | Phone registration | Implemented and tested | Auth tests normalize a formatted number, refuse duplicate registration and check the incomplete-profile gate. Browser registration succeeded. |
| A2 | 1 | Mock verification | Implemented and tested | Auth tests cover wrong, expired, consumed and superseded challenges, five attempts and issuance limits. The browser displays the public demo code. |
| A3 | 1 | Display name and avatar | Implemented and tested | The first Chrome flow saved a name and avatar color, reloaded, verified both and saved an about line. |
| A4 | 1 | Login, logout and persistent session | Implemented and tested | Cookie restoration, explicit logout, revoked bearer and expired refresh tests passed. Removing the cookie and reloading returned to login. |
| A5 | 1 | Recent activity order | Implemented and tested | Conversation tests check recency after a send. The receiving sidebar moved the new text to its first row. |
| A6 | 2 | Conversation and contact search | Implemented and tested | Name and phone searches passed with current-user exclusion and public-field checks. Chrome tested contacts, clearing search, [global message results](message-search.png), [single-chat search](search-chat.png) and a jump to an older message outside the loaded page. |
| A7 | 2 | Add contact | Implemented and tested | Contact tests cover directional add, duplicate, self, missing ownership and delete. Chrome started a direct chat from a newly added contact. |
| A8 | 2 | Unread indicators | Implemented and tested | Bounded and out-of-order reads passed. A scrolled-up browser kept the later message unread until jumping to it. |
| A9 | 2 | Preview | Implemented and tested | The conversation test and recipient browser checked the latest text. The screenshot shows preview, local time and unread badges. |
| A10 | 2 | Presence or last seen | Implemented and tested | Two sockets for one account kept the user online until the last disconnected. The live header showed online and suppressed presence during disconnection. |
| A11 | 2 | Live direct messages | Implemented and tested | Independent Asha and Ravi browser contexts exchanged text in both directions. The API test checked immediate socket delivery. |
| A12 | 2 | Timestamps | Implemented and tested | API timestamps ended in Z. Chrome compared the rendered bubble time with the locale-formatted ISO value. |
| A13 | 2 | Delivery and read checks | Implemented and tested | REST and socket acknowledgement tests passed. Chrome saw delivered before opening, read after opening and sent while offline. |
| A14 | 2 | Typing | Implemented and tested | Socket tests received start and stop. Chrome saw animated typing and its removal when the reply was sent. |
| A15 | 2 | Sending through read states | Implemented and tested | Chrome held one request to observe Sending, aborted it, then retried successfully. Server replay tests counted a single row and rejected changed payloads. |
| A16 | 2 | Durable messages | Implemented and tested | A new Python interpreter reopened the same database and read both message kinds. One test suppressed broadcast and recovered the committed message. |
| A17 | 2 | Group creation | Implemented and tested | Chrome created a named group with two contacts. API tests rejected empty and duplicate selections. |
| A18 | 2 | Group chat | Implemented and tested | Three browser contexts showed one copy each. API receipt totals excluded the sender and removed members. |
| A19 | 2 | Member list | Implemented and tested | Group details and roles were checked in group settings and the API. Chrome edited the group description and avatar. |
| A20 | 2 | Admin controls | Implemented and tested | Admin add/remove, member denial, automatic admin succession on voluntary departure, removal during a send and post-revocation socket isolation passed. |
| A21 | 2 | Persistent groups | Implemented and tested | Fresh interpreter read stored group details, four memberships and a group message with receipts. Reload after membership changes retained the new count. |
| A22 | 1–3 | Signal-like layout and navigation | Implemented and tested | Reviewed incoming and empty chats at 1917 × 1008, the 1440 and 1024 views, login, drawer and offline screen. Chrome checked the standard 64 px rail and 340 px sidebar, and the wide 100 px rail and 400 px sidebar. The narrow layout supports Back and long messages. |
| A23 | 2 | Bubbles and threading | Implemented and tested | Reviewed chronological bubbles, grouped sender labels and day separators. Chrome verified multiline composition, history pagination and scroll preservation. |
| A24 | 2 | Forms, modals, search and filters | Implemented and tested | Incorrect-code feedback, search, filter, contact dialogs and group forms, Escape and focus return passed. |
| A25 | 2 | Toasts | Implemented and tested | Chrome checked profile saved, contact added and contact removed notices. Inspected notification position in the offline screenshot. |
| A26 | 2 | Settings placeholders | Implemented and tested | Chrome verified the privacy disclosure and the two clearly labeled coming-soon preferences. |
| A27 | 3 | Sample data | Implemented and tested | Ran the CLI twice and verified 8 users, 8 chats and 33 messages. A separate subprocess regression checks repeatability. |
| A28 | 3 | README, stack, setup, architecture, API, schema and assumptions | Implemented and tested | Reviewed README against commands, SQL snapshot and API routes. A clean Python installation and npm ci both succeeded. |
| A29 | 3 | Public GitHub with frontend and backend | Public repository | [Shivam-creator7/signal-clone](https://github.com/Shivam-creator7/signal-clone) contains both source directories. |
| A30 | 3 | Working hosted demo and both links | Deployed and tested | [Vercel demo](https://signal-clone-shivam.vercel.app) and [Railway API health](https://api-production-aeb90c8b.up.railway.app/health). Two isolated Chrome sessions verified login, secure refresh cookies, reload, typing and direct and group message delivery. |

Optional per pages 2–3 are attachments, reactions, quoted replies, disappearing messages, dark theme, responsive enhancements and shortcuts. Calls, stories and linked devices can be omitted. The demo explicitly discloses the absence of real encryption.

## Executed verification

Commands below use PowerShell from the repository root. The fresh-install checks used separate temporary directories. The browser suite used a temporary SQLite database and three independent Chrome sessions against the production build.

| Command or inspection | Result |
|---|---|
| `python -m venv tmp\verify` followed by `tmp\verify\Scripts\python.exe -m pip install -r backend\requirements.txt` and `tmp\verify\Scripts\python.exe -m pip check` | Clean install. No broken requirements. All 13 API tests available at initial setup passed there. |
| `backend\.venv\Scripts\python.exe -m pytest backend/tests -q --tb=short -o faulthandler_timeout=30` | **21 passed** on 13 December 2026, including release identification, invitation delivery and revocation, join approvals, message expiry, scoped search, literal matching and pagination. |
| `python -m ruff check app tests` and `python -m ruff format --check app tests` in the backend environment | All checks passed. 59 files formatted. |
| `python -m app.seed.seed_data` twice from backend | Second run made no changes. Foreign keys on, WAL active, no foreign-key violations. |
| SQLite DDL replay in a separate in-memory database | All ten application tables created and foreign-key check clear. |
| Compare design section 22.2 with FastAPI OpenAPI method/path pairs | 27 matched, none missing. Socket behavior checked separately. |
| `npm.cmd --prefix tmp\verify-frontend ci --no-fund --no-audit` using the copied manifest and lockfile | 368 packages installed. npm flagged ESLint 9 as deprecated. |
| `npm.cmd --prefix frontend run typecheck` and `npm.cmd --prefix frontend run lint` | Both passed with zero TypeScript or lint errors. |
| `npm.cmd --prefix frontend run build` | Production webpack build passed with all app routes generated. |
| `$env:PW_CHANNEL="chrome"; npm.cmd --prefix frontend test` | **5 passed** on 13 December 2026. Node printed a terminal color environment warning. |
| Visual inspection | [Incoming](incoming.png) and [empty chat](empty-chat.png) at 1917 × 1008, [group at 1440 × 900](desktop.png) and [direct at 1024 × 768](direct.png). Also reviewed login, offline and group settings captures. |

See [backend tests](../backend/tests), [main browser workflows](../frontend/tests/chat.spec.ts), [dark desktop tests](../frontend/tests/desktop.spec.ts) and [recovery browser test](../frontend/tests/recovery.spec.ts). Screenshots provide visual evidence independently of automated state assertions.

## Review findings and corrections

- Chrome could retain an open socket after a network transition. The first offline check failed. Browser offline and online events now explicitly tear down and reconnect the socket. Retested successfully.
- During recovery the active thread queues socket messages and merges them by ID with REST pages. The final test delivered 105 missed messages and another during a delayed real history response. All appeared in sequence once. It also tested loading an older page and jumping to unread content.
- A toast overlapped the composer and stale presence remained visible offline. Moved the toast up, hid the stale online marker and reviewed the updated screenshot.
- The Windows default test event loop reported connection resets on abrupt disconnection. The isolated test server uses the selector loop. The final run completed without that exception. Updated the HTTP test client in response to the Starlette deprecation warning.
- The sandbox restricted local sockets and build output. The final backend, production build and Chrome checks ran with the required permissions. The two original local ports were occupied and the existing listeners were left alone.

## Implementation choices and limits

- The Scaler PDF permits the selected stack. Section 22 clarifies earlier conflicting details. Read acknowledgements use a single message.status event. UUID message IDs remain public while SQLite allocates global sequence numbers. No duplicate socket send path or HTTP seed endpoint exists.
- Local ports are 3011 and 8011. Local development generates a signing key when no environment secret is supplied. The code limits issuance to three per phone and twelve per IP per minute to allow several students to demonstrate from one address. Demo groups allow 50 invitees plus the creator.
- Small shared components, contact types and related settings are combined. Request and event validation uses Pydantic. Response mapping lives in typed client contracts and explicit backend serializers. The only cached message thread is the currently selected one. The browser fetches the latest unread pages for background delivery and loads other histories on selection.
- Presence reflects connected sessions. The seed supplies last-seen times without pretending offline accounts have sockets. The local app supports text only and has no cryptographic privacy. Failed sends can be retried in the open thread. There is no cross-restart offline draft queue.
- Dark mode is the default throughout at the user's request. At widths of 1600 px and above the layout uses the wider reference proportions. The browser manages the title and window controls. The workspace starts at the chat headers. Full screen is available from the Chats options menu.
- The direct conversation card shows the actual peer, saved-contact status and number of groups with two active memberships. An API test checks that the count updates after a member leaves. The demo has no identity verification or message-request system, so it does not invent acceptance events. Block and report actions are outside this UI pass.
- Visual similarity is a qualitative assessment of the specified desktop layout. Exact pixel parity has not been established. The browser checks used Chrome on Windows. Production load and real SMS were outside the scope of the demo.

