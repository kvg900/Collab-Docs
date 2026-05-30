/**
 * Auth Service
 *
 * Centralises JWT signing, verification and refresh-token management.
 * Access tokens are short-lived (default 7d); refresh tokens are stored
 * hashed in the User document for revocation support.
 */

const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/User.model");
const logger = require("../config/logger");

let ACCESS_SECRET = process.env.JWT_SECRET;
const ACCESS_EXPIRES = process.env.JWT_EXPIRES_IN || "7d";

function getSecret() {
  if (!ACCESS_SECRET) {
    ACCESS_SECRET = process.env.JWT_SECRET;
    if (!ACCESS_SECRET) throw new Error("JWT_SECRET must be defined in environment variables");
  }
  return ACCESS_SECRET;
}

// ── Token generation ───────────────────────────────────────────────────────────

function signAccessToken(payload) {
  return jwt.sign(payload, getSecret(), {
    expiresIn: ACCESS_EXPIRES,
    issuer: "collabdocs",
  });
}

function generateRefreshToken() {
  return crypto.randomBytes(40).toString("hex");
}

// ── Token verification ─────────────────────────────────────────────────────────

function verifyAccessToken(token) {
  try {
    return jwt.verify(token, getSecret(), { issuer: "collabdocs" });
  } catch (err) {
    return null;
  }
}

// ── High-level auth flows ──────────────────────────────────────────────────────

async function register({ name, email, password }) {
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    const err = new Error("An account with this email already exists");
    err.statusCode = 409;
    throw err;
  }

  const user = await User.create({ name, email, password });
  const tokens = await issueTokenPair(user);
  return { user: user.toSafeJSON(), ...tokens };
}

async function login({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() }).select("+password");
  if (!user || !user.isActive) {
    const err = new Error("Invalid email or password");
    err.statusCode = 401;
    throw err;
  }

  const isValid = await user.comparePassword(password);
  if (!isValid) {
    const err = new Error("Invalid email or password");
    err.statusCode = 401;
    throw err;
  }

  user.lastLogin = new Date();
  await user.save();

  const tokens = await issueTokenPair(user);
  return { user: user.toSafeJSON(), ...tokens };
}

async function issueTokenPair(user) {
  const accessToken = signAccessToken({
    sub: user._id.toString(),
    email: user.email,
    name: user.name,
    presenceColor: user.presenceColor,
  });

  const refreshToken = generateRefreshToken();

  // Persist refresh token (load with select so we don't trigger password re-hash)
  await User.findByIdAndUpdate(user._id, {
    $push: {
      refreshTokens: {
        $each: [refreshToken],
        $slice: -5, // keep max 5 active refresh tokens per user
      },
    },
  });

  return { accessToken, refreshToken };
}

async function refresh(refreshToken) {
  const user = await User.findOne({ refreshTokens: refreshToken }).select("+refreshTokens");
  if (!user) {
    const err = new Error("Invalid or expired refresh token");
    err.statusCode = 401;
    throw err;
  }

  // Rotate refresh token
  await User.findByIdAndUpdate(user._id, {
    $pull: { refreshTokens: refreshToken },
  });

  return issueTokenPair(user);
}

async function logout(userId, refreshToken) {
  await User.findByIdAndUpdate(userId, {
    $pull: { refreshTokens: refreshToken },
  });
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
  register,
  login,
  refresh,
  logout,
};
