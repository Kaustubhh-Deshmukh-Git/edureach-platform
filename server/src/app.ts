import express from "express";
import cors from "cors";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.config.ts";
import { connectDB } from "./config/database.config.ts";
import { initializeKnowledgeBase } from "./services/rag.service.ts";
import { logger } from "./utils/logger.util.ts";
import { authRoutes } from "./routes/auth.routes.ts";
import { chatRoutes } from "./routes/chat.routes.ts";
import { vapiRoutes } from "./routes/vapi.routes.ts";
import { errorHandler } from "./middleware/error-handler.middleware.ts";
import { notFound } from "./middleware/notFound.middleware.ts";

export const app = express();

if (env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

const allowedOrigins = env.CLIENT_URL.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

if (process.env["VERCEL_URL"]) {
  allowedOrigins.push(`https://${process.env["VERCEL_URL"]}`);
}
if (process.env["VERCEL_BRANCH_URL"]) {
  allowedOrigins.push(`https://${process.env["VERCEL_BRANCH_URL"]}`);
}

let kbInitPromise: Promise<void> | null = null;

async function ensureKnowledgeBaseReady(): Promise<void> {
  if (!kbInitPromise) {
    kbInitPromise = initializeKnowledgeBase()
      .then(() => undefined)
      .catch((error: unknown) => {
        kbInitPromise = null;
        throw error;
      });
  }
  return kbInitPromise;
}

app.use(helmet());
app.use(
  cors({
    origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    credentials: true,
  }),
);
app.use(express.json({ limit: "10kb" }));

if (env.NODE_ENV !== "test") {
  app.use(
    pinoHttp({
      logger,
      autoLogging: true,
    }),
  );

  app.use("/api/auth", (_req, _res, next) => {
    connectDB()
      .then(() => next())
      .catch(next);
  });

  app.use("/api/chat", (_req, _res, next) => {
    connectDB()
      .then(() => ensureKnowledgeBaseReady())
      .then(() => next())
      .catch(next);
  });
}

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: "ok",
      uptime: process.uptime(),
    },
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/vapi", vapiRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
