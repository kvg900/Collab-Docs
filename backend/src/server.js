/**
 * CollabDocs — Backend Server Entry Point
 *
 * Boots the Express HTTP server and the standalone WebSocket server.
 * The two servers share the same MongoDB connection but run on
 * separate ports so WebSocket traffic can be independently scaled.
 */

require("dotenv").config();
const http = require("http");
const app = require("./app");
const { connectDB } = require("./config/database");
const { createWSServer } = require("./websocket/wsServer");
const logger = require("./config/logger");

const HTTP_PORT = process.env.PORT || 5000;
const WS_PORT = process.env.WS_PORT || 5001;

async function bootstrap() {
  // 1. Connect to MongoDB
  await connectDB();

  // 2. Start HTTP (REST API) server
  const httpServer = http.createServer(app);
  httpServer.listen(HTTP_PORT, () => {
    logger.info(`REST API listening on port ${HTTP_PORT} [${process.env.NODE_ENV}]`);
  });

  // 3. Start WebSocket (Yjs collaboration) server
  const wsServer = createWSServer(WS_PORT);
  logger.info(`WebSocket server listening on port ${WS_PORT}`);

  // Graceful shutdown
  const shutdown = async (signal) => {
    logger.info(`${signal} received — shutting down gracefully`);
    wsServer.close();
    httpServer.close(async () => {
      const mongoose = require("mongoose");
      await mongoose.connection.close();
      logger.info("MongoDB connection closed");
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

bootstrap().catch((err) => {
  console.error("Fatal bootstrap error:", err);
  process.exit(1);
});
