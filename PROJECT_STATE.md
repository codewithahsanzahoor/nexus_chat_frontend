# Nexus Chat — Project State

> Last Updated: <YYYY-MM-DD>
> Current Stage: Stage 7 — Infra Hardening + Tests
> Overall Status: 🟠 In Progress

## Stack
- **Backend**: Express 4 + TypeScript + MongoDB (Mongoose 8) + Socket.IO 4 + JWT + bcrypt
- **Frontend**: React 19 + Redux Toolkit + Vite 6 + Tailwind (CDN) + axios + socket.io-client
- **AI**: Gemini (`@google/genai`) — not yet integrated
- **Infra**: Docker (multi-stage, non-root), single instance

## Repo Layout
nexus_chat_backend/
config/db.ts
controllers/{authController,chatController}.ts
middleware/authMiddleware.ts
models/{User,Conversation,Message}.ts
routes/{authRoutes,chatRoutes}.ts
app.ts index.ts Dockerfile package.json tsconfig.json
nexus_chat_frontend/
components/{CreateGroupModal,SettingsModal}.tsx
services/{api,geminiService,socket}.ts
store/slices/{authSlice,chatSlice}.ts
store/store.ts
App.tsx index.tsx index.html vite.config.ts

text

## Current Architecture (as-is)

### Auth
- `POST /api/auth/register` → bcrypt hash, JWT 30d
- `POST /api/auth/login`
- `GET  /api/auth/users` (protect) — *only online users*
- `PUT  /api/auth/update-profile` (protect)

### Chat
- `GET  /api/chat/conversations` (protect)
- `GET  /api/chat/messages/:conversationId` (protect) — *no membership check*
- `POST /api/chat/conversations` (protect)
- `POST /api/chat/messages` (protect) — *no membership check*

### Sockets (JWT auth on handshake)
- `io.use` verifies JWT from `socket.handshake.auth.token` or `Authorization: Bearer` header; sets `socket.data.userId` server-side.
- `join_user()` — marks user online using `socket.data.userId` (client-supplied userId ignored)
- `join_conversation(conversationId)` — requires conversation participant
- `send_message({ conversationId, text })` — server validates, saves `Message`, updates `lastMessageTime`, broadcasts `{ conversationId, message }` as `receive_message`
- `typing` / `stop_typing` — require participant; emit `{ conversationId, userId }`
- `disconnect` — updates status, lastSeen
- `error_msg` — emitted to socket on authz/validation failures

### Frontend
- Login/Signup screen
- Sidebar conversations list
- Main chat panel
- Right detail panel
- Settings modal, Create-group modal
- Socket listeners: `receive_message`, `user_typing`, `user_status_changed`

## Known Issue Summary
- 🔴 11 Security issues (see ISSUES.md)
- 🟠 19 Bugs
- 🟡 11 Feature gaps
- 🔵 10 Improvements

## Data Models
- **User**: name, email(unique), password(hash), avatar, status(online|offline|typing), role, location, lastSeen
- **Conversation**: type(direct|group), participants[], groupName, lastMessageTime
- **Message**: conversationId, senderId, text, status(sent|delivered|read)

## Environment Variables
Backend (.env): `MONGODB_URI`, `PORT`, `JWT_SECRET`, `NODE_ENV`, `FRONTEND_URL`
Frontend (.env): `VITE_API_URL`, `VITE_SOCKET_URL`, `GEMINI_API_KEY`

## Health
- Build: ✅ (tsc + vite build)
- Tests: ❌ none
- Docker build: ❌ fails (no lockfile)
- Socket auth: ✅
- REST authz: ❌
## Changelog

### 2026-12-28 — Stage 5: Frontend Features
- FEAT-01: Added "New Chat" button in sidebar footer and new `components/NewChatModal.tsx` (glass-effect styled, lists `allUsers` from `/auth/users` with online status). Selecting a user POSTs `/chat/conversations` `{ type:'direct', participants:[user._id] }`, adds the returned conversation if new, and activates it.
- FEAT-06: `chatSlice` gained `incrementUnread`, `clearUnread`, and `markMessagesRead` reducers; `setConversations` defaults `unreadCount` to 0 and `setActiveConversation` clears it. `receive_message` dispatches `incrementUnread` for messages from others in non-active conversations; sidebar shows a red badge with `conv.unreadCount` and clicking a conversation dispatches `clearUnread`.
- FEAT-07: Read receipts — when the active conversation has incoming messages with `status !== 'read'`, the frontend calls `PUT /chat/messages/:conversationId/read` (backend endpoint to be added in backend repo; expected to `updateMany` status to `read` and emit `messages_read { conversationId }`). New `messages_read` socket listener dispatches `markMessagesRead`; self-triggered echoes are suppressed via `pendingReadReceiptsRef`. Message bubbles now render status ticks: `done` (sent), dim `done_all` (delivered), primary `done_all` (read).
- FEAT-10: Login/signup screen renders `auth.error` (`text-red-400`) under the submit button; new `clearError` authSlice action dispatched on Login/Sign Up mode switch.
- FEAT-11: `theme` state initializes from `localStorage.getItem('theme')` (fallback `'dark'`) and persists via `localStorage.setItem('theme', theme)` in the theme `useEffect`.
- `vite build` passes.

### 2026-12-28 — Stage 1: Auth & Config Hardening
- SEC-06: Added `config/env.ts` with fail-fast env validation; `JWT_SECRET` is now required (no `'secret'` fallback) in `authMiddleware` and `authController`.
- SEC-07: HTTP CORS restricted to `FRONTEND_URL` (default `http://localhost:3000`) with `credentials: true`.
- SEC-08: Removed `AUTH_API_KEY` reference from `.env` (`.example.env` was already clean).
- SEC-09: Replaced hardcoded JWT in `api_tests.http` with `PASTE_TOKEN_HERE`; added `*.http` and `nexus-chat-*.txt` to `.gitignore`.
- SEC-11: `authMiddleware` returns 401 `'User no longer exists'` when the token's user is gone.
- BUG-04: `registerUser` validates name (>=2 chars), email regex, and password (>=6 chars) with 400 responses.
- BUG-18: Boot is now async — `await connectDB()` before `server.listen`, `process.exit(1)` on failure.

### 2026-12-28 — Stage 2: REST API Authorization & Validation
- SEC-04: `getMessages` and `sendMessage` now verify the conversation exists (404) and that `req.user.id` is a participant (403).
- SEC-05: `createConversation` validates `type` (`direct`/`group` only), requires exactly one other participant for `direct`, requires non-empty `groupName` and >=1 other participant for `group`, and verifies all participant users exist via `User.find` (400 "Some participants do not exist").
- BUG-01: `getUsers` returns all users except self with `-password`; `?online=true` filters to online only.
- BUG-02: `createConversation` re-fetches with `.populate('participants','-password')` before responding; existing direct conversations are also returned populated.
- BUG-03: `sendMessage` validates `conversationId` is a valid ObjectId and `text` is non-empty trimmed string -> 400 instead of 500.
- BUG-05: `createConversation` returns the existing direct conversation (200) when one already exists between the same two users (`$all` + `$size: 2`).
- BUG-06: Group conversations require `groupName`; direct requires exactly 2 total participants (self + 1).
- BUG-15: `updateProfile` trims `name`, enforces 2-60 chars, and validates `avatar` starts with `http`.
- BUG-16: `getConversations` sorts by `lastMessageTime: -1`.
- BUG-17: Added `middleware/errorHandler.ts` (CastError -> 400 "Invalid id", ValidationError -> 400 first message, else 500 "Something went wrong") registered after all routes; controllers now pass errors via `next(error)` instead of leaking `error.message`.

### 2026-12-28 — Stage 3: Socket.IO Authentication & Authorization
- SEC-01: Added `io.use` handshake middleware — verifies JWT (from `handshake.auth.token` or `Authorization: Bearer` header) against `env.JWT_SECRET`, loads the user, rejects with `Error('Not authorized')` on failure, and sets `socket.data.userId`. All handlers now use `socket.data.userId`; client-sent userId is ignored (`join_user` takes no payload arg).
- SEC-02: `join_conversation` validates the conversation exists and `socket.data.userId` is a participant before `socket.join`; emits `error_msg: 'Not allowed'` otherwise.
- SEC-03: `send_message` now accepts `{ conversationId, text }`, validates input, checks membership, saves the `Message` (status `sent`), updates `Conversation.lastMessageTime`, and broadcasts `receive_message` with `{ conversationId, message }` to the room. Client-supplied message objects are never broadcast.
- `typing`/`stop_typing` also require membership and emit server-side `{ conversationId, userId }`; DB status updates retained.
- **New socket contract (frontend must be updated in Stage 4):** client must connect with `auth: { token }` (JWT), emit `send_message` with `{ conversationId, text }` only, and render messages from `receive_message`'s `message` field. Current frontend sends a client-built message object and relies on echo — it will break until Stage 4 updates it.
- REST endpoints unchanged; no schema changes; `tsc` build passes.

### 2026-12-28 — Stage 4: Frontend Session & Messaging Correctness
- BUG-07: `handleSendMessage` now dispatches `addMessage` with the REST-saved message (formatted `timestamp`) and emits the new Stage-3 contract `send_message` `{ conversationId, text }`; `chatSlice.addMessage` dedupes by `_id` and maintains `conv.lastMessage`.
- BUG-08: Added `socket.on('connect')` handler that re-emits `join_user` and re-joins every conversation room (reads fresh state via `store.getState()`); socket now connects with `auth: { token }` for the Stage-3 JWT handshake.
- BUG-09: Chat input emits `typing` debounced 500ms and `stop_typing` after 2s idle or immediately on send; timers cleaned up on unmount and conversation change.
- BUG-10: `SettingsModal` email field uses `user.email || ''` instead of the hardcoded address.
- BUG-11: Added `reset` reducer to `chatSlice`; logout button dispatches `logout()` + `reset()`.
- BUG-12: Sidebar shows `conv.lastMessage?.text` (fallback: last of `conv.messages`, else "No messages") and formats time via `formatLastMessageTime` (HH:MM today / "Yesterday" / DD/MM). Backend `lastMessage` field supported via new optional `Conversation.lastMessage` type; backend not in this repo so frontend fallback used.
- BUG-13: `user_status_changed` triggers a throttled (5s) `fetchAllUsers()` when the userId is unknown to `allUsers`.
- BUG-19: `receive_message` from the other participant clears the typing indicator; `updateUserStatus` already no-ops for unknown participants.
- Types: `Message.createdAt?` and `Conversation.lastMessage?` added. `vite build` passes; two pre-existing `import.meta.env` tsc errors remain (missing vite/client types).

### 2026-12-30 — Stage 6: Gemini Proxy (frontend portion)
- SEC-10: removed `define: { 'process.env.API_KEY'/'GEMINI_API_KEY' }` from `vite.config.ts` (and the now-unused `loadEnv`); removed `@google/genai` dependency; removed `GEMINI_API_KEY` from `.example.env`. No Gemini key reaches the browser bundle (verified `dist/` clean).
- FEAT-05 frontend: `services/geminiService.ts` `getGeminiResponse(conversationId, prompt)` now POSTs `/ai/chat` via the axios `api` client and returns `{ reply, message }`; no direct Google calls.
- `types.ts`: `User.isBot?: boolean` added. `NewChatModal` sorts bot users first so "Nexus Bot" is easy to start a chat with.
- `App.tsx` `handleSendMessage`: when the active conversation includes a bot participant, calls `getGeminiResponse` after the user message is saved and dispatches `addMessage` with the persisted bot reply (deduped by `_id`; socket `receive_message` also delivers it).
- `vite build` passes.

### 2026-12-31 — Stage 7 (frontend portion): Cleanup + Mobile Responsive
- IMP-09: Removed `node-fetch` dependency and deprecated `@types/socket.io-client` devDep; deleted unused `constants.ts` mock data (`geminiService.ts` kept — wired via `POST /api/ai/chat`).
- IMP-10: `App.tsx` sidebar is now collapsible below `lg`: `sidebarOpen` state, hamburger toggle in chat header (`lg:hidden`), close button + backdrop in sidebar, "Browse conversations" button in empty state; sidebar is `fixed inset-y-0 left-0 w-full` overlay on mobile and `lg:static lg:w-[380px]` on desktop. Selecting a conversation auto-closes it on mobile.
- `vite build` passes.
