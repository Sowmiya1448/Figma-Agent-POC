import fs from "node:fs/promises";
import path from "node:path";
import { ASSETS_DIR, STORAGE_DIR, WORKSPACE_ROOT } from "./config.js";

export async function ensureStorage() {
  await fs.mkdir(STORAGE_DIR, { recursive: true });
}

export function safeId(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "figma-design";
}

export interface AssetEntry {
  nodeId: string;
  name: string;
  kind: "png" | "svg";
  file: string;
  width: number | null;
  height: number | null;
}

/**
 * Write the design JSON and its exported asset files (storage/assets/<id>/).
 * The asset folder is replaced, so a re-extract never leaves stale files behind.
 */
export async function saveDesign(
  id: string,
  design: { assets?: AssetEntry[] } & Record<string, unknown>,
  files: (AssetEntry & { data: Buffer })[] = []
) {
  await ensureStorage();
  const safe = safeId(id);
  const dir = assetDir(safe);
  await fs.rm(dir, { recursive: true, force: true });
  if (files.length) {
    await fs.mkdir(dir, { recursive: true });
    for (const f of files) await fs.writeFile(path.join(dir, f.file), f.data);
  }
  design.assets = files.map(({ data: _data, ...entry }) => entry);
  const filePath = path.join(STORAGE_DIR, `${safe}.json`);
  await fs.writeFile(filePath, JSON.stringify(design, null, 2), "utf8");
  return { filePath, assetDir: files.length ? dir : null };
}

export function assetDir(id: string) {
  return path.join(ASSETS_DIR, safeId(id));
}

/** Absolute path of one asset file, or null if the name is unsafe. */
export function assetPath(id: string, file: string) {
  if (!/^[a-z0-9_-]+\.(png|svg)$/i.test(file)) return null;
  return path.join(assetDir(id), file);
}

/**
 * Copy a design's assets into a folder inside the workspace (e.g. a screen's
 * assets/ folder) so generated code can import them. Refuses paths outside it.
 */
export async function copyAssetsTo(id: string, target: string) {
  const dest = path.resolve(WORKSPACE_ROOT, target);
  const rel = path.relative(WORKSPACE_ROOT, dest);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`copyTo must be inside the workspace (${WORKSPACE_ROOT}).`);
  }
  const design = await readDesign(id);
  const assets: AssetEntry[] = design.assets ?? [];
  await fs.mkdir(dest, { recursive: true });
  for (const a of assets) await fs.copyFile(path.join(assetDir(id), a.file), path.join(dest, a.file));
  return { dest, assets };
}

export async function listDesigns() {
  await ensureStorage();
  const files = (await fs.readdir(STORAGE_DIR)).filter((f) => f.endsWith(".json"));
  const items = [];
  for (const file of files) {
    try {
      const data = JSON.parse(await fs.readFile(path.join(STORAGE_DIR, file), "utf8"));
      items.push({
        id: file.replace(/\.json$/, ""),
        designName: data.designName ?? file,
        extractedAt: data.extractedAt ?? null,
        sourceUrl: data.source?.url ?? null,
        nodeCount: countNodes(data.nodes ?? []),
        assetCount: Array.isArray(data.assets) ? data.assets.length : 0
      });
    } catch {
      // Ignore malformed artifacts; do not prevent other designs being listed.
    }
  }
  return items;
}

export async function readDesign(id: string) {
  const filePath = path.join(STORAGE_DIR, `${safeId(id)}.json`);
  return JSON.parse(await fs.readFile(filePath, "utf8"));
}

function countNodes(nodes: unknown[]): number {
  return nodes.reduce<number>((total, item) => {
    const node = item as { children?: unknown[] };
    return total + 1 + countNodes(node.children ?? []);
  }, 0);
}
// Identify a Figma URL by file key + node-id, so links that differ only in
// file name, tracking params or "1:23" vs "1-23" still match.
export function figmaSourceKey(url: string) {
  try {
    const u = new URL(url);
    const fileKey = u.pathname.split("/").filter(Boolean)[1] ?? "";
    const nodeId = (u.searchParams.get("node-id") ?? "").replace(/:/g, "-");
    return `${fileKey}|${nodeId}`;
  } catch {
    return url;
  }
}

// Return a previously extracted design for the same Figma file + node, if any.
export async function findDesignBySourceUrl(url: string) {
  await ensureStorage();
  const key = figmaSourceKey(url);
  const files = (await fs.readdir(STORAGE_DIR)).filter((f) => f.endsWith(".json"));
  for (const file of files) {
    try {
      const data = JSON.parse(await fs.readFile(path.join(STORAGE_DIR, file), "utf8"));
      if (data.source?.url && figmaSourceKey(data.source.url) === key) {
        return { id: file.replace(/\.json$/, ""), design: data };
      }
    } catch {
      // Skip malformed files.
    }
  }
  return null;
}
