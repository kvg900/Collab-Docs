/**
 * Express Application
 *
 * Wires together all middleware, routes and error handlers.
 * Intentionally kept thin — business logic lives in services/controllers.
 */

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const fs = require("fs");
const path = require("path");

const authRoutes = require("./routes/auth.routes");
const documentRoutes = require("./routes/document.routes");
const roomRoutes = require("./routes/room.routes");
const fileRoutes = require("./routes/file.routes");
const commentRoutes = require("./routes/comment.routes");
const revisionRoutes = require("./routes/revision.routes");
const {
  errorHandler,
  notFoundHandler,
} = require("./middleware/error.middleware");
const logger = require("./config/logger");

const app = express();

app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS) || 0);

// ── Security middleware ────────────────────────────────────────────────────────
app.use(helmet());
const ALLOWED_ORIGINS = [
  process.env.FRONTEND_URL, // This will be Vercel URL in production
];

// Fallback for local development if FRONTEND_URL isn't explicitly set in your local .env
if (process.env.NODE_ENV !== "production") {
  ALLOWED_ORIGINS.push(
    "http://localhost:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3001",
  );
}

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow no-origin requests (curl, Postman, mobile apps)
      if (!origin) return callback(null, true);
      if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
      callback(new Error("CORS blocked: " + origin));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

// Health check reachable through nginx/CloudFront (only /api/* is routed there)
app.get("/api/health", (req, res) => res.json({ ok: true }));

// ── Rate limiting ──────────────────────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later." },
});
app.use("/api/", limiter);

// Auth routes get a stricter limit
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: {
    error: "Too many authentication attempts, please try again later.",
  },
});
app.use("/api/auth/", authLimiter);

// ── General middleware ─────────────────────────────────────────────────────────
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(
  morgan("combined", { stream: { write: (msg) => logger.http(msg.trim()) } }),
);

// Serve uploaded files statically (protected in production via signed URLs)
const uploadDir = path.join(__dirname, "../uploads");

// Automatically create the directory if it's missing on the cloud server
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Now this line will never throw an error
app.use("/uploads", express.static(uploadDir));

// ── Health check ───────────────────────────────────────────────────────────────
app.get("/health", (req, res) =>
  res.json({
    status: "ok",
    service: "collabdocs-api",
    timestamp: new Date().toISOString(),
  }),
);

// ── API Routes ─────────────────────────────────────────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/rooms", roomRoutes);
app.use("/api/files", fileRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/revisions", revisionRoutes);

// ── Error handling ─────────────────────────────────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
