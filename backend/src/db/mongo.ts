import mongoose from "mongoose";
import "../config.js"; // loads backend/.env

/** Connection string from .env: `mongo_db_url` (MONGO_DB_URL / MONGODB_URI also accepted). */
export function mongoUrl() {
  const url = (process.env.mongo_db_url ?? process.env.MONGO_DB_URL ?? process.env.MONGODB_URI)?.trim();
  if (!url) {
    throw new Error("MongoDB is not configured: set mongo_db_url in backend/.env (e.g. mongodb://localhost:27017/figmaAgent).");
  }
  return url;
}

// Fail fast instead of buffering queries forever when the server is down.
mongoose.set("bufferCommands", false);
mongoose.set("strictQuery", true);

let connecting: Promise<typeof mongoose> | null = null;

/**
 * Connect once and reuse the connection. Safe to call before every query.
 * The database name comes from the URL path (e.g. .../figmaAgent); MONGO_DB_NAME overrides it.
 */
export async function connectMongo() {
  if (mongoose.connection.readyState === 1) return mongoose;
  connecting ??= mongoose
    .connect(mongoUrl(), {
      dbName: process.env.MONGO_DB_NAME || undefined,
      serverSelectionTimeoutMS: 10_000
    })
    .then((m) => {
      console.error(`[mongo] Connected to database '${m.connection.name}'.`);
      return m;
    })
    .catch((error) => {
      connecting = null; // allow a retry on the next call
      throw new Error(`Could not connect to MongoDB: ${error instanceof Error ? error.message : String(error)}`);
    });
  return connecting;
}

/** Close the connection so short-lived scripts (CLI, db:init) can exit. */
export async function disconnectMongo() {
  connecting = null;
  await mongoose.disconnect();
}
