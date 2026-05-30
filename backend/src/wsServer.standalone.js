/**
 * Standalone WebSocket server entry point.
 * Used for separate deployment (e.g. Render second service).
 * Shares the same MongoDB as the REST API.
 */
require("dotenv").config();
const { connectDB } = require("./config/database");
const { createWSServer } = require("./websocket/wsServer");
const logger = require("./config/logger");

const WS_PORT = process.env.WS_PORT || process.env.PORT || 5001;

async function bootstrap() {
  await connectDB();
  createWSServer(WS_PORT);
  logger.info(
    `WebSocket server listening on port ${WS_PORT} [${process.env.NODE_ENV}]`,
  );
}

bootstrap().catch((err) => {
  console.error("WebSocket server failed to start:", err);
  process.exit(1);
});
