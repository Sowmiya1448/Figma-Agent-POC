import { assetsEnabled, extractFigmaUrl, normalizeDesign } from "./figma.js";
import { progress } from "./progress.js";
import { findDesignBySourceUrl, safeId, saveDesign } from "../storage.js";
import { errorMessage, logError } from "../logger.js";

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
    let cached: Awaited<ReturnType<typeof findDesignBySourceUrl>>;
    try {
      cached = await findDesignBySourceUrl(figmaUrl);
    } catch (error) {
      // MongoDB is unreachable: stop now instead of extracting for minutes and failing to save.
      logError("pipeline:cacheLookup", error, { figmaUrl });
      throw error;
    }
    // Designs saved before asset export existed have no `assets` array: re-extract those when assets are wanted.
    const hasAssetInfo = Array.isArray(cached?.design.assets);
    if (cached && (hasAssetInfo || !wantAssets)) {
      console.info(`[figma] Reusing saved design '${cached.id}' (extracted ${cached.design.extractedAt}); Figma not contacted.`);
      return { cached: true as const, id: cached.id, design: cached.design };
    }
    if (cached) console.info(`[figma] Saved design '${cached.id}' has no exported assets; extracting again.`);
  }

  // extractFigmaUrl logs and closes the progress log itself when the browser part fails.
  let raw: unknown;
  try {
    raw = await extractFigmaUrl(figmaUrl, { assets: wantAssets });
  } catch (error) {
    logError("pipeline:extract", error, { figmaUrl, assets: wantAssets });
    throw error;
  }

  // From here on the extraction succeeded; a failure means the result could not be processed or stored.
  try {
    const { design, files } = normalizeDesign(raw, figmaUrl);
    const id = safeId(options.designId ?? String(design.designName));
    await saveDesign(id, design, files);
    progress.step(`Saved JSON + ${files.length} asset${files.length === 1 ? "" : "s"} to MongoDB`);
    progress.finish(true, `design '${id}'`);
    return { cached: false as const, id, design };
  } catch (error) {
    logError("pipeline:save", error, { figmaUrl });
    progress.finish(false, errorMessage(error).split("\n")[0].slice(0, 160));
    throw error;
  }
}
