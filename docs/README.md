# CollabDocs — Collaborative Rich-Text Editor

> A full-stack MERN application for real-time multi-user document editing, built on a microservices-inspired architecture with Yjs + WebSocket collaboration.

### link-https://collab-docs-client.onrender.com
---
### video demo - 

https://github.com/user-attachments/assets/337febf4-3630-458b-960a-b2ae74167e7d
https://github.com/user-attachments/assets/cd9ee5ec-9866-49bd-83a8-f2e47b2eb6c6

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


## AWS Deployment

CollabDocs was deployed on AWS as a single-instance production setup: **CloudFront** for HTTPS/WSS, one **EC2** instance running **nginx + pm2**, and **MongoDB Atlas** for the database. The same codebase also runs on Render; the AWS setup was built to get hands-on experience with AWS infrastructure and to compare it against a managed platform.

> **Status:** _(edit before publishing)_ Deployed and verified end to end, then torn down to avoid ongoing cost. The live demo link at the top of this README points to the Render deployment. The full procedure below can be repeated in about 20 minutes.

### Architecture

```
                         ┌──────────────────────────┐
Browser ── https / wss ─►│        CloudFront        │  TLS termination, *.cloudfront.net
                         │  (no caching, AllViewer) │
                         └────────────┬─────────────┘
                                      │ HTTP :80
                                      ▼
                         ┌──────────────────────────┐
                         │   EC2 (Amazon Linux 2023) │
                         │   nginx                   │
                         │    ├─ /       → React build (static files)
                         │    ├─ /api/*  → Express   :5000  (pm2)
                         │    └─ /ws/*   → Yjs WS    :5001  (pm2)
                         └────────────┬─────────────┘
                                      │ TLS, IP allowlist
                                      ▼
                              MongoDB Atlas (unchanged)
```

The browser only ever talks to one HTTPS origin. The page, the REST API and the WebSocket all share it, which removes CORS problems and avoids mixed-content errors (a page served over `https://` can only open `wss://` connections).

### Why this design

| Decision | Reason |
|----------|--------|
| Single EC2 instance | The Yjs `Y.Doc` for each room lives in the memory of one WebSocket process, so one instance keeps every collaborator on the same process without needing Redis |
| nginx on the instance | One public port (80) fans out to the REST API, the WebSocket server and the static frontend, and handles the WebSocket upgrade |
| pm2 | Restarts the Node process on crash and on reboot, and gives log access and zero-downtime reloads |
| CloudFront in front | Gives HTTPS and `wss://` on a free `*.cloudfront.net` domain, with no certificate to manage on the server and no custom domain required |
| Caching disabled | Every request is dynamic (API, auth, WebSocket), so caching would risk serving stale or another user's data |
| MongoDB Atlas kept | The database layer was already managed and working, so moving it added risk without benefit |
| Disk uploads kept | Uploads are parsed and deleted immediately, and with one instance there is nothing to share between servers |
| S3, Cognito, DynamoDB skipped | Not needed at this scale; the existing JWT auth and MongoDB cover those roles |

### AWS resources used

| Resource | Configuration |
|----------|---------------|
| EC2 | Amazon Linux 2023, `t3.small` (2 GB RAM, needed for PDF parsing alongside two Node processes) |
| Elastic IP | Attached to the instance so the address survives reboots |
| Security group | SSH (22) from my IP only, HTTP (80) from anywhere |
| CloudFront | One custom origin (the EC2 public DNS name), HTTP only on port 80, origin read timeout 60 s |
| AWS Budgets | $10/month alert enabled before launching anything |
| MongoDB Atlas | Network Access allowlist contains the Elastic IP (`/32`) |

### CloudFront settings

| Setting | Value | Why |
|---------|-------|-----|
| Origin | EC2 public DNS name (not the IP) | CloudFront origins need a DNS name |
| Origin protocol | HTTP only, port 80 | nginx listens on 80; TLS ends at CloudFront |
| Origin read timeout | 60 s | Keeps long-lived WebSocket connections from being cut |
| Viewer protocol policy | Redirect HTTP to HTTPS | Force secure connections |
| Allowed methods | GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE | The API uses all of them |
| Cache policy | `CachingDisabled` | All responses are dynamic or user-specific |
| Origin request policy | `AllViewer` | Forwards the `Authorization` header and the WebSocket upgrade headers |
| AWS WAF | Not enabled | Paid add-on; AWS Shield Standard is included, and the app has its own rate limiting |

### nginx configuration

`/etc/nginx/conf.d/collabdocs.conf`:

```nginx
server {
  listen 80;
  server_name _;
  client_max_body_size 25m;          # allows 20 MB uploads

  root /var/www/collabdocs;          # React build output

  location / {
    try_files $uri /index.html;      # client-side routing
  }

  location /api/ {
    proxy_pass http://127.0.0.1:5000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $http_x_forwarded_proto;
  }

  location /ws/ {
    proxy_pass http://127.0.0.1:5001/;   # trailing slash strips "/ws", so the
                                         # server still sees /<roomId>?token=...
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_read_timeout 3600s;
  }
}
```

### Code changes required for AWS

Only two small changes were needed in `backend/src/app.js`:

```js
const app = express();

// CloudFront + nginx sit in front of Express. Without this, every user appears
// to share one IP and falls into the same rate-limit bucket.
app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS) || 0);

// ... after the CORS block, before the rate limiter:
app.get("/api/health", (req, res) => res.json({ ok: true }));
```

`/api/health` is needed because nginx and CloudFront only forward paths under `/api/`.

### Environment variables on the server

`backend/.env` (permissions `chmod 600`):

```
NODE_ENV=production
PORT=5000
WS_PORT=5001
MONGODB_URI=<Atlas connection string>
JWT_SECRET=<64+ character random string>
FRONTEND_URL=https://<distribution>.cloudfront.net
TRUST_PROXY_HOPS=2          # CloudFront + nginx
```

`frontend/.env.production` (values are baked in at build time):

```
VITE_API_URL=https://<distribution>.cloudfront.net
VITE_WS_URL=wss://<distribution>.cloudfront.net/ws
```

### Deployment steps

**1. Prepare accounts**
1. Create a $10/month AWS Budget with email alerts.
2. Use an IAM user or Identity Center user with MFA instead of the root account.

**2. Launch the server**
1. Launch an EC2 `t3.small` with Amazon Linux 2023 and a security group allowing SSH from your IP and HTTP from anywhere.
2. Allocate an Elastic IP and associate it with the instance.
3. In Atlas, go to **Security → Network Access** and add `<elastic-ip>/32`.

**3. Install the runtime**

```bash
sudo dnf install -y git nginx
curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
sudo dnf install -y nodejs
sudo npm install -g pm2
```

**4. Run the backend**

```bash
git clone <repo-url> collabdocs && cd collabdocs/backend
npm ci --omit=dev
cp .env.example .env && chmod 600 .env && nano .env
pm2 start src/server.js --name collabdocs
pm2 save
pm2 startup            # run the command it prints, then: pm2 save
```

**5. Configure nginx**

```bash
sudo nano /etc/nginx/conf.d/collabdocs.conf     # paste the config above
sudo mkdir -p /var/www/collabdocs && sudo chown ec2-user /var/www/collabdocs
sudo nginx -t && sudo systemctl enable --now nginx
curl http://<elastic-ip>/api/health             # expect {"ok":true}
```

**6. Create the CloudFront distribution** with the settings in the table above, then copy its `*.cloudfront.net` domain into `FRONTEND_URL` and run `pm2 restart collabdocs --update-env`.

**7. Build and upload the frontend** (from a laptop):

```bash
cd frontend && npm run build
scp -i <key>.pem -r dist/* ec2-user@<elastic-ip>:/var/www/collabdocs/
```

**8. Verify**
- Register, log in, create a room and open it in two browsers.
- Confirm live typing, cursors, comments, revisions, file import and PDF/DOCX export.
- In browser DevTools, the WebSocket request should return status `101`.
- Refresh on a deep link such as `/editor/<roomId>` and confirm it loads.

### Updating a running deployment

```bash
# Backend
ssh -i <key>.pem ec2-user@<elastic-ip>
cd collabdocs && git pull
cd backend && npm ci --omit=dev && pm2 reload collabdocs

# Frontend (from a laptop)
cd frontend && npm run build
scp -i <key>.pem -r dist/* ec2-user@<elastic-ip>:/var/www/collabdocs/
```

### Troubleshooting notes

| Symptom | Cause and fix |
|---------|---------------|
| CloudFront returns 502 | Origin protocol is set to HTTPS or Match viewer; it must be HTTP only on port 80 |
| WebSocket never connects | Origin request policy is not `AllViewer`, or the nginx `/ws/` block is missing the `Upgrade` headers |
| WebSocket drops after about 30 s | Origin read timeout is too low; set it to 60 s |
| Users share one rate limit and get blocked together | `TRUST_PROXY_HOPS` is wrong; with CloudFront and nginx it must be `2` |
| Requests go to `/api/api/...` | `VITE_API_URL` already includes `/api`, or `api.js` adds the prefix twice |
| Mongo connection fails | The Elastic IP is missing from Atlas Network Access |
| `scp` says permission denied | Missing `-i <key>.pem`, wrong key, or the key file is not `chmod 400` |
| Edits lost after switching servers | Two backends served the same database at once; only one server should handle real rooms at a time |

### Security notes

- SSH is restricted to a single IP, and secrets live in a `chmod 600` `.env`, outside the repository.
- Auth endpoints have a 20-requests-per-15-minutes limit and the API has a general limit, both enforced in Express.
- AWS Shield Standard is included with CloudFront at no cost.
- Hardening that was identified but not required for the demo: restrict port 80 to the CloudFront origin-facing managed prefix list, replace SSH with Session Manager, move secrets to SSM Parameter Store, add a custom domain, and ship logs to CloudWatch.

### AWS vs Render: trade-offs

| | Render | AWS (this setup) |
|---|--------|------------------|
| Deploy | Automatic on `git push` | Manual (SSH, pull, reload) |
| Cold starts | Free tier sleeps after inactivity, dropping WebSocket sessions | Always on |
| Control | Limited | Full control of nginx, timeouts and the OS |
| Operations | Managed | Patching, disk, monitoring and recovery are my responsibility |
| Failure recovery | Automatic restarts | Single instance, so an instance failure means downtime |
| Cost | Free tier available | Instance and public IPv4 address billed continuously |

The AWS setup was used to learn the infrastructure and to evaluate it against Render. For a single-instance application at this scale, a managed platform is the lower-maintenance choice, which is why the AWS resources were torn down after validation.

### Tearing the deployment down

To avoid ongoing charges, remove everything in this order:

1. **Terminate** the EC2 instance (stopping it is not enough; the volume still bills).
2. **Release** the Elastic IP (an unattached one is billed hourly).
3. **Disable**, then **delete**, the CloudFront distribution.
4. Delete leftover EBS volumes and snapshots.
5. Remove the EC2 IP from Atlas Network Access.
6. Keep the AWS Budget alert active.

### Scaling this further

Moving beyond one instance would require:

1. **Redis (ElastiCache)** and `y-redis` so Yjs updates are shared across WebSocket processes.
2. **An Application Load Balancer** with WebSocket support in front of multiple instances, replacing the single nginx origin.
3. **S3** for uploads in place of local disk (the `upload.js` file is the only change needed, as noted above).
4. **An Auto Scaling group** and a MongoDB replica set for availability.
