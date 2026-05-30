# CollabDocs — Collaborative Rich-Text Editor

> A full-stack MERN application for real-time multi-user document editing, built on a microservices-inspired architecture with Yjs + WebSocket collaboration.

## link-https://collab-docs-client.onrender.com
---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Tech Stack](#tech-stack)
3. [Project Structure](#project-structure)
4. [How Real-Time Collaboration Works](#how-real-time-collaboration-works)
5. [Authentication & Authorization](#authentication--authorization)
6. [Document Management](#document-management)
7. [File Upload & Parsing](#file-upload--parsing)
8. [Export System](#export-system)
9. [Revision History](#revision-history)
10. [Collaborative Comments](#collaborative-comments)
11. [Getting Started](#getting-started)
12. [Environment Variables](#environment-variables)
13. [API Reference](#api-reference)
14. [Scalability & Production Notes](#scalability--production-notes)

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         Browser Client                          │
│   React + Tiptap + Yjs + y-websocket                           │
└───────────┬──────────────────────┬──────────────────────────────┘
            │ REST (HTTP :5000)     │ Yjs sync (WS :5001)
            ▼                      ▼
┌───────────────────┐  ┌───────────────────────────────────────┐
│  Express REST API │  │   Yjs WebSocket Collaboration Server  │
│  (src/app.js)     │  │   (src/websocket/wsServer.js)         │
│                   │  │                                       │
│  Routes:          │  │  • Authenticates via JWT query param  │
│  /api/auth        │  │  • Manages in-memory Y.Doc per room   │
│  /api/rooms       │  │  • y-protocols sync + awareness       │
│  /api/documents   │  │  • Periodic MongoDB persistence       │
│  /api/comments    │  │  • Auto-revision snapshots            │
│  /api/revisions   │  └───────────────────────────────────────┘
│  /api/files       │              │ Mongoose
└───────────────────┘              ▼
            │               ┌─────────────┐
            └───────────────► MongoDB     │
                            │             │
                            │ Collections:│
                            │  users      │
                            │  rooms      │
                            │  documents  │
                            │  revisions  │
                            │  comments   │
                            └─────────────┘
```

The REST API and WebSocket server run as **separate Node.js processes on separate ports**. They share the same MongoDB database. This separation means:

- WebSocket traffic can be independently load-balanced or scaled (e.g. behind a sticky-session load balancer)
- The REST API can be horizontally scaled behind a standard HTTP load balancer
- Each service can be deployed, restarted, or monitored independently

---

## Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Frontend Framework | React 18 + Vite | SPA with fast HMR |
| Editor | Tiptap 2 (ProseMirror) | Rich text editing primitives |
| CRDT / Collaboration | Yjs | Conflict-free shared data structures |
| Real-time Transport | `ws` + `y-websocket` | Binary WebSocket sync protocol |
| Presence (cursors) | `y-protocols/awareness` | Lightweight presence broadcasts |
| Styling | Tailwind CSS | Utility-first with custom design tokens |
| Backend Framework | Express.js | HTTP REST API |
| Database | MongoDB + Mongoose | Document storage, Yjs state persistence |
| Auth | JWT (access + refresh tokens) | Stateless authentication |
| File Parsing | mammoth (DOCX), pdf-parse (PDF) | Import uploaded files |
| PDF Export | pdfkit | Generate PDF buffers server-side |
| DOCX Export | docx | Generate Word documents server-side |
| Logging | winston | Structured JSON logs |

---

## Project Structure

```
collabdocs/
├── backend/
│   ├── src/
│   │   ├── server.js          # Entry point — boots HTTP + WS servers
│   │   ├── app.js             # Express app, middleware, routes wiring
│   │   ├── config/
│   │   │   ├── database.js    # MongoDB connection with retry logic
│   │   │   ├── logger.js      # Winston logger (dev/prod formats)
│   │   │   └── upload.js      # Multer file upload configuration
│   │   ├── models/
│   │   │   ├── User.model.js      # Auth credentials, presence color
│   │   │   ├── Room.model.js      # Collaboration rooms, access list
│   │   │   ├── Document.model.js  # Tiptap JSON + Yjs binary state
│   │   │   ├── Revision.model.js  # Timestamped document snapshots
│   │   │   └── Comment.model.js   # Inline comments with replies
│   │   ├── services/
│   │   │   ├── auth.service.js        # JWT sign/verify, login/register flows
│   │   │   ├── document.service.js    # CRUD, Yjs persistence, revisions
│   │   │   ├── fileParser.service.js  # PDF → Tiptap JSON, DOCX → Tiptap JSON
│   │   │   └── export.service.js      # Tiptap JSON → PDF buffer / DOCX buffer
│   │   ├── middleware/
│   │   │   └── error.middleware.js    # JWT auth guard, error handler
│   │   ├── controllers/
│   │   │   ├── auth.controller.js
│   │   │   ├── room.controller.js
│   │   │   ├── document.controller.js
│   │   │   ├── file.controller.js
│   │   │   ├── comment.controller.js
│   │   │   └── revision.controller.js
│   │   ├── routes/            # Express Router files (one per controller)
│   │   └── websocket/
│   │       └── wsServer.js    # Yjs WebSocket server — the collaboration core
│   ├── uploads/               # Temporary file upload storage
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── main.jsx           # React root + Toaster setup
│   │   ├── App.jsx            # Route definitions, auth guards
│   │   ├── index.css          # Tailwind + Tiptap editor styles
│   │   ├── contexts/
│   │   │   └── AuthContext.jsx     # User session, token management
│   │   ├── hooks/
│   │   │   ├── useRoom.js          # Room + document data fetching
│   │   │   ├── useComments.js      # Comment CRUD
│   │   │   └── useRevisions.js     # Revision list + restore
│   │   ├── services/
│   │   │   └── api.js              # Axios client with base URL
│   │   ├── pages/
│   │   │   ├── LoginPage.jsx
│   │   │   ├── RegisterPage.jsx
│   │   │   ├── DashboardPage.jsx   # Room grid, create/join modals
│   │   │   ├── EditorPage.jsx      # Editor layout + all panel coordination
│   │   │   └── NotFoundPage.jsx
│   │   └── components/
│   │       └── editor/
│   │           ├── CollaborativeEditor.jsx  # Tiptap + Yjs wiring
│   │           ├── EditorToolbar.jsx        # Formatting toolbar
│   │           ├── PresenceBar.jsx          # Connected user avatars
│   │           ├── Sidebar.jsx              # Sliding side panel wrapper
│   │           ├── CommentsPanel.jsx        # Comment thread UI
│   │           ├── RevisionHistoryPanel.jsx # Version list + restore
│   │           ├── FileUploadModal.jsx      # Drag-and-drop file import
│   │           └── AccessModal.jsx          # Room access management
│   └── .env.example
│
└── docs/
    └── README.md  ← you are here
```

---

## How Real-Time Collaboration Works

### The Yjs Data Model

Each collaborative room maintains a **`Y.Doc`** — a CRDT document that can be modified by multiple peers concurrently without conflicts. Tiptap binds to a named `Y.XmlFragment` within the Y.Doc called `"default"`.

Every keystroke, formatting change, or cursor move is encoded as a compact **update binary** (a delta, not the full document). These updates are exchanged between peers via the WebSocket server.

### Sync Protocol (y-protocols)

```
Client A                  WS Server                  Client B
   │                          │                          │
   │──── SyncStep1 ──────────►│                          │
   │                          │◄──── SyncStep1 ─────────│
   │◄─── SyncStep2 ───────────│                          │
   │                          │──── SyncStep2 ──────────►│
   │                          │                          │
   │  (documents are now in sync)                        │
   │                          │                          │
   │──── Update delta ────────►│──── Update delta ───────►│
   │                          │                          │
```

1. On connect, the server sends **SyncStep1** (its state vector — a compact summary of what it knows)
2. The client responds with **SyncStep2** (all updates the server is missing)
3. The server applies these updates and broadcasts them to all other clients
4. After initial sync, each edit is a tiny binary delta broadcast to all peers

### Awareness (Cursor Presence)

Awareness is a **separate lightweight channel** built into y-protocols. It carries ephemeral state — cursor positions, user name/color, online status — that is **not persisted** (unlike the document CRDT).

Each client sets its local awareness state:
```js
provider.awareness.setLocalStateField("user", {
  name: user.name,
  color: user.presenceColor,
  email: user.email,
});
```

Tiptap's `CollaborationCursor` extension reads awareness states and renders colored cursor carets + name labels for every other connected user.

### Persistence Strategy

The Y.Doc lives **in memory** on the WebSocket server for the duration of a session. Two persistence mechanisms protect against data loss:

1. **Periodic auto-save**: Every 10 seconds after the last edit, the Yjs binary state (`Y.encodeStateAsUpdate`) and a Tiptap JSON snapshot are written to MongoDB
2. **On empty room**: When the last user disconnects, a final save is performed immediately
3. **On session resume**: When the first user joins a room, the saved Yjs binary state is applied to a fresh Y.Doc before any sync begins — so the user picks up exactly where they left off

---

## Authentication & Authorization

### Token Strategy

- **Access tokens**: Short-lived JWTs (default 7 days), stored in memory (not localStorage) to prevent XSS theft
- **Refresh tokens**: Cryptographically random 40-byte hex strings, stored hashed in the User document. Up to 5 active refresh tokens per user (supports multi-device)
- On page reload: the app reads the refresh token from `sessionStorage` and exchanges it for a new access token

### Room Access Control

Every Room document holds an `allowedUsers` array of `{ email, role }` entries. On every request:

```
Room.canAccess(requestEmail, requestUserId)
  → true  if isPublic
  → true  if requestUserId === room.owner
  → true  if email in allowedUsers[]
  → false otherwise
```

For WebSocket connections, the JWT is passed as a URL query parameter (`?token=<jwt>`) — the only practical way to authenticate WebSocket connections in browsers. The WS server validates it before allowing the connection.

---

## Document Management

Each Room has exactly **one Document**. The Document stores:

| Field | Type | Purpose |
|-------|------|---------|
| `content` | Mixed (JSON) | Tiptap/ProseMirror JSON — used for export, search preview |
| `yjsState` | Buffer | Binary Yjs state vector — used to resume real-time sessions |
| `textPreview` | String | First 500 chars of plain text — shown in dashboard cards |
| `wordCount` | Number | Computed word count |
| `lastEditedBy` | ObjectId → User | Last editor attribution |

The REST API (`PUT /api/documents/:roomId/content`) accepts Tiptap JSON from the frontend as a periodic fallback save — complementing the Yjs auto-persistence.

---

## File Upload & Parsing

**Supported formats**: PDF, DOCX, DOC (up to 20MB by default)

### Flow

```
Browser → multipart/form-data → POST /api/files/:roomId/upload
  → Multer saves to disk (./uploads/)
  → fileParser.service.js:
      PDF  → pdf-parse  → plain text → Tiptap paragraph nodes
      DOCX → mammoth    → HTML       → Tiptap nodes (headings, bold, italic, lists)
  → Parsed Tiptap JSON returned to frontend
  → Frontend calls editor.commands.setContent(json)
  → Content propagates to all collaborators via Yjs
  → Temp file deleted from disk
```

The parsed content becomes the new document state and is immediately visible to all collaborators in the room.

---

## Export System

Documents can be exported without leaving the editor:

| Format | Library | Quality |
|--------|---------|---------|
| PDF | pdfkit | Paragraph, heading, bold/italic, lists, blockquote, code blocks |
| DOCX | docx | All of the above + proper Word styles/structure |

**Flow**: `GET /api/documents/:roomId/export/:format`

The server reads the stored Tiptap JSON, walks the ProseMirror node tree via `flattenContent()`, and builds the output buffer. The buffer is streamed back as a file download.

---

## Revision History

Auto-revisions are created **every 5 minutes** while users are active. Manual revisions can be saved at any time with a custom label.

### Storage

Revisions store the full Tiptap JSON snapshot and (optionally) the Yjs binary state. Up to **50 revisions** are kept per document — older ones are automatically pruned.

### Restore Flow

1. User clicks **Preview** → server returns revision content → editor renders it in read-only mode
2. User clicks **Restore this version**:
   - Current state is saved as a new "Before revert" revision
   - The revision's content + Yjs state are written to the Document
   - Frontend reloads the content into the editor
   - All collaborators see the reverted state immediately via Yjs sync

---

## Collaborative Comments

Comments are anchored to a text selection via `{ from, to, selectedText }` positions in the ProseMirror document. A unique `commentMarkId` is stored and can be used to apply a visual mark in the editor.

### Features

- Create comment on any text selection from the toolbar
- Threaded replies (one level deep)
- Resolve/close comments
- Click the quoted text to scroll editor to that position
- Comment count badge in the editor header

---

## Getting Started

### Prerequisites

- Node.js ≥ 18
- MongoDB ≥ 6 (local or Atlas)

### Backend

```bash
cd backend
cp .env.example .env
# Edit .env — set MONGODB_URI and JWT_SECRET at minimum
npm install
npm run dev
```

The REST API starts on **port 5000**, the WebSocket server on **port 5001**.

### Frontend

```bash
cd frontend
cp .env.example .env
# VITE_API_URL=http://localhost:5000
# VITE_WS_URL=ws://localhost:5001
npm install
npm run dev
```

Opens at **http://localhost:3000**

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NODE_ENV` | No | `development` | `development` or `production` |
| `PORT` | No | `5000` | REST API port |
| `WS_PORT` | No | `5001` | WebSocket server port |
| `MONGODB_URI` | **Yes** | — | MongoDB connection string |
| `JWT_SECRET` | **Yes** | — | 64+ character random string for JWT signing |
| `JWT_EXPIRES_IN` | No | `7d` | Access token TTL |
| `FRONTEND_URL` | No | `http://localhost:3000` | CORS allowed origin |
| `MAX_FILE_SIZE_MB` | No | `20` | Max upload file size |
| `UPLOAD_DIR` | No | `./uploads` | Temporary upload directory |

### Frontend (`frontend/.env`)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `VITE_API_URL` | No | `/api` (proxied) | Backend REST API base URL |
| `VITE_WS_URL` | No | `ws://localhost:5001` | WebSocket server URL |

---

## API Reference

### Auth

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | Public | Register new user |
| POST | `/api/auth/login` | Public | Login, get token pair |
| POST | `/api/auth/refresh` | Public | Refresh access token |
| POST | `/api/auth/logout` | Bearer | Invalidate refresh token |
| GET | `/api/auth/me` | Bearer | Get current user profile |

### Rooms

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/rooms` | Bearer | List my rooms |
| POST | `/api/rooms` | Bearer | Create room |
| POST | `/api/rooms/join` | Bearer | Join by roomId |
| GET | `/api/rooms/:roomId` | Bearer | Get room details |
| PATCH | `/api/rooms/:roomId` | Bearer | Update room settings |
| DELETE | `/api/rooms/:roomId` | Bearer | Archive room |
| POST | `/api/rooms/:roomId/access` | Owner | Add/remove access |

### Documents

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/documents/:roomId` | Bearer | Get document JSON |
| PUT | `/api/documents/:roomId/content` | Bearer | Save content (fallback) |
| GET | `/api/documents/:roomId/export/pdf` | Bearer | Download PDF |
| GET | `/api/documents/:roomId/export/docx` | Bearer | Download DOCX |

### Files

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/files/:roomId/upload` | Bearer | Upload + parse PDF/DOCX |

### Comments

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/comments/:roomId` | Bearer | List active comments |
| POST | `/api/comments/:roomId` | Bearer | Create comment |
| POST | `/api/comments/:roomId/reply/:commentId` | Bearer | Add reply |
| PATCH | `/api/comments/:roomId/resolve/:commentId` | Bearer | Resolve comment |

### Revisions

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/revisions/:roomId` | Bearer | List revisions |
| POST | `/api/revisions/:roomId` | Bearer | Save manual revision |
| GET | `/api/revisions/:roomId/:revisionId` | Bearer | Get revision content |
| POST | `/api/revisions/:roomId/revert/:revisionId` | Owner | Revert to revision |

### WebSocket

Connect to: `ws://localhost:5001/<roomId>?token=<accessToken>`

Messages use the `y-protocols` binary format:
- `0x00` — Sync messages (document state)
- `0x01` — Awareness messages (presence/cursor)

---

## Scalability & Production Notes

### Horizontal Scaling (WebSocket)

Because each Y.Doc lives in the process memory of `wsServer.js`, running multiple WS server instances requires a **shared in-memory layer** (e.g. Redis) to broadcast Yjs updates across processes. A recommended approach:

1. Use `y-redis` or a custom Redis pub/sub adapter in `wsServer.js`
2. Each WS instance subscribes to a per-room channel
3. When a client sends an update, publish it to Redis → all instances broadcast to their local clients

### Horizontal Scaling (REST API)

The REST API is stateless (JWTs) and scales horizontally with any HTTP load balancer. Ensure `MONGODB_URI` points to a replica set for high availability.

### MongoDB Indexes

The models define the key indexes:
- `Room`: `roomId` (unique), `owner`, `allowedUsers.email`
- `Document`: `room` (unique)
- `Revision`: `document + createdAt` (compound)
- `Comment`: `room`, `commentMarkId`

### File Storage

For production, replace disk-based `multer` storage with S3 or similar object storage to support multi-instance deployments. The `upload.js` config file is the only change needed.

### HTTPS / WSS

In production, serve both services behind nginx/Caddy with TLS:
- REST API: `https://api.yourdomain.com`
- WebSocket: `wss://ws.yourdomain.com`

Update `FRONTEND_URL`, `VITE_API_URL`, and `VITE_WS_URL` accordingly.

### Refresh Token Security

For maximum security, move refresh tokens from `sessionStorage` to **httpOnly cookies** (immune to JavaScript XSS). Update `auth.controller.js` to set `Set-Cookie` headers and read the cookie in the refresh endpoint.
