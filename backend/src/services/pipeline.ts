import { assetsEnabled, extractFigmaUrl, normalizeDesign } from "./figma.js";
import { progress } from "./progress.js";
import { findDesignBySourceUrl, safeId, saveDesign } from "../storage.js";

export interface ExtractAndSaveOptions {
  designId?: string;
  /** Export PNG images + SVG icons (default true unless FIGMA_EXPORT_ASSETS=0). */
  assets?: boolean;
  /** Ignore a saved copy of the same Figma file + node and extract again. */
  refresh?: boolean;
}

/**
 * The one extraction path used by the CLI, the HTTP API and the MCP server:
 * reuse a saved copy if possible, otherwise extract → normalize → save JSON + assets.
 */
export async function extractAndSave(figmaUrl: string, options: ExtractAndSaveOptions = {}) {
  const wantAssets = assetsEnabled(options.assets);

  if (!options.refresh) {
    const cached = await findDesignBySourceUrl(figmaUrl);
    // Designs saved before asset export existed have no `assets` array: re-extract those when assets are wanted.
    const hasAssetInfo = Array.isArray(cached?.design.assets);
    if (cached && (hasAssetInfo || !wantAssets)) {
      console.info(`[figma] Reusing saved design '${cached.id}' (extracted ${cached.design.extractedAt}); Figma not contacted.`);
      return { cached: true as const, id: cached.id, design: cached.design, filePath: null, assetDir: null };
    }
    if (cached) console.info(`[figma] Saved design '${cached.id}' has no exported assets; extracting again.`);
  }

  const raw = await extractFigmaUrl(figmaUrl, { assets: wantAssets });
  const { design, files } = normalizeDesign(raw, figmaUrl);
  const id = safeId(options.designId ?? String(design.designName));
  const saved = await saveDesign(id, design, files);
  progress.step(`Saved JSON + ${files.length} asset file${files.length === 1 ? "" : "s"}`);
  progress.finish(true, `design '${id}'`);
  console.info(`[figma] JSON:   ${saved.filePath}`);
  if (saved.assetDir) console.info(`[figma] Assets: ${saved.assetDir}`);
  return { cached: false as const, id, design, ...saved };
}
