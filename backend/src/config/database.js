/**
 * MongoDB Connection
 *
 * Uses Mongoose with connection pooling and retry logic.
 */

const mongoose = require("mongoose");
const logger = require("./logger");

const MONGO_OPTIONS = {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
};

let retries = 0;
const MAX_RETRIES = 5;

async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not defined in environment variables");
  }

  try {
    await mongoose.connect(uri, MONGO_OPTIONS);
    retries = 0;
    logger.info(`MongoDB connected: ${mongoose.connection.host}`);
  } catch (err) {
    retries++;
    logger.error(`MongoDB connection attempt ${retries} failed: ${err.message}`);
    if (retries < MAX_RETRIES) {
      logger.info(`Retrying in 5 seconds...`);
      await new Promise((r) => setTimeout(r, 5000));
      return connectDB();
    }
    throw new Error(`Failed to connect to MongoDB after ${MAX_RETRIES} attempts`);
  }

  mongoose.connection.on("disconnected", () => {
    logger.warn("MongoDB disconnected — attempting reconnect");
  });

  mongoose.connection.on("reconnected", () => {
    logger.info("MongoDB reconnected");
  });
}

module.exports = { connectDB };
