/**
 * Authentication & Error Middleware
 */

const { verifyAccessToken } = require("../services/auth.service");
const logger = require("../config/logger");

// ── JWT auth guard ─────────────────────────────────────────────────────────────

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "No access token provided" });
  }

  const token = authHeader.split(" ")[1];
  const payload = verifyAccessToken(token);

  if (!payload) {
    return res.status(401).json({ error: "Invalid or expired access token" });
  }

  req.user = payload; // { sub, email, name, presenceColor }
  next();
}

// ── Error handlers ─────────────────────────────────────────────────────────────

function notFoundHandler(req, res) {
  res.status(404).json({
    error: "Not found",
    path: req.originalUrl,
    method: req.method,
  });
}

function errorHandler(err, req, res, next) {
  logger.error(`${req.method} ${req.originalUrl} — ${err.message}`, {
    stack: process.env.NODE_ENV === "development" ? err.stack : undefined,
  });

  // Mongoose validation errors
  if (err.name === "ValidationError") {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ error: "Validation failed", details: messages });
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0];
    return res.status(409).json({ error: `Duplicate value for field: ${field}` });
  }

  // Multer errors
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ error: `File too large. Max size: ${process.env.MAX_FILE_SIZE_MB || 20}MB` });
  }

  const status = err.statusCode || err.status || 500;
  res.status(status).json({
    error: err.message || "Internal server error",
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
}

module.exports = { authenticate, notFoundHandler, errorHandler };
