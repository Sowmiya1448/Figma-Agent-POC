import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

// Project root = one level above src/ (or dist/), so paths work no matter
// which directory the API or MCP server is launched from.
export const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Load backend/.env here, before any setting (PORT, mongo_db_url, ...) is read.
// quiet: the MCP server talks JSON-RPC over stdout, so dotenv must not print there.
dotenv.config({ path: path.join(PROJECT_ROOT, ".env"), quiet: true });

export const PORT = Number(process.env.PORT ?? 4317);
