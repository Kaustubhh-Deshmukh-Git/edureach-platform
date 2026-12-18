import mongoose from "mongoose";
import { env } from "./env.config.ts";
import { logger } from "../utils/logger.util.ts";

let connectPromise: Promise<typeof mongoose> | null = null;

export async function connectDB(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }
  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = mongoose
    .connect(env.MONGODB_URI)
    .then((conn) => {
      const host = conn.connection.host;
      const name = conn.connection.name;
      logger.info(`MongoDB connected: ${host}/${name}`);
      return conn;
    })
    .catch((error: unknown) => {
      connectPromise = null;
      logger.error(error, "MongoDB connection error");
      throw error;
    });

  return connectPromise;
}

export async function disconnectDB(): Promise<void> {
  connectPromise = null;
  try {
    await mongoose.disconnect();
    logger.info("MongoDB disconnected successfully");
  } catch (error) {
    logger.error(error, "MongoDB disconnection error");
    throw error;
  }
}
