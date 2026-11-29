import path from "node:path";
import { fileURLToPath } from "node:url";

// Project root = one level above src/ (or dist/), so paths work no matter
// which directory the API or MCP server is launched from.
export const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const PORT = Number(process.env.PORT ?? 4317);
export const STORAGE_DIR = path.resolve(
  PROJECT_ROOT,
  process.env.DESIGN_STORAGE_DIR ?? "./storage/designs"
);

// Exported PNG/SVG assets: <ASSETS_DIR>/<designId>/<file>, next to the designs folder.
export const ASSETS_DIR = path.join(path.dirname(STORAGE_DIR), "assets");

// The workspace (repo) root, one level above backend/. MCP copies assets only inside it.
export const WORKSPACE_ROOT = path.resolve(PROJECT_ROOT, "..");
