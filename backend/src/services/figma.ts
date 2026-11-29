import {
  createFigmaScraperCore,
  CookieSessionStore
} from "@figtools/core";
import { ScrollingFigmaNodeSource } from "./figma-node-source.js";
import { FastFigmaNodeSource } from "./fast-figma-node-source.js";
import { authenticateWithInstalledBrowser } from "./browser-login.js";
import { progress } from "./progress.js";
import { safeId } from "../storage.js";
import type { FigmaSession, InteractiveLogin, SessionStore } from "@figtools/core";

function describeError(error: unknown) {
  if (!(error instanceof Error)) {
    return "Unexpected non-Error failure";
  }

  const code =
    "code" in error && typeof error.code === "string" ? ` (${error.code})` : "";
  const message = error.message
    .split(/\r?\n/, 1)[0]
    .replace(/https?:\/\/\S+/gi, "[URL]")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]")
    .slice(0, 200);

  return `${error.name}${code}: ${message}`;
}

const cookieStore = new CookieSessionStore();
const sessionStore: SessionStore = {
  getSession: () => cookieStore.getSession(),
  async saveSession(session: FigmaSession) {
    console.info("[figma-auth] Saving the authenticated session.");
    try {
      await cookieStore.saveSession(session);
      console.info("[figma-auth] Session saved to ~/.figma-scraper/session.json.");
    } catch (error) {
      console.error(`[figma-auth] Session save failed: ${describeError(error)}`);
      throw error;
    }
  }
};

const interactiveLogin: InteractiveLogin = {
  async authenticate(): Promise<FigmaSession> {
    console.info(
      "[figma-auth] Opening your installed Chrome/Edge for Figma sign-in."
    );
    try {
      const session = await authenticateWithInstalledBrowser();
      console.info("[figma-auth] Figma sign-in was detected.");
      return session;
    } catch (error) {
      console.error(`[figma-auth] Browser/login step failed: ${describeError(error)}`);
      throw error;
    }
  }
};

// FIGMA_FAST_EXTRACT=0 falls back to the original (slower) node source.
const gateway = process.env.FIGMA_FAST_EXTRACT === "0" ? new ScrollingFigmaNodeSource() : new FastFigmaNodeSource();

const core = createFigmaScraperCore({ sessionStore, interactiveLogin, gateway });

export async function loginToFigma() {
  return core.reauthenticate();
}

/** Steps logged by `progress`; keep in sync with the progress.step()/skip() calls. */
export const EXTRACTION_STEPS = 8;

export interface ExtractOptions {
  /** Export image layers (PNG) and icons (SVG). Default true; FIGMA_EXPORT_ASSETS=0 turns it off. */
  assets?: boolean;
}

export function assetsEnabled(requested?: boolean) {
  return requested ?? process.env.FIGMA_EXPORT_ASSETS !== "0";
}

export async function extractFigmaUrl(url: string, options: ExtractOptions = {}) {
  let assets = assetsEnabled(options.assets);
  if (assets && !(gateway instanceof FastFigmaNodeSource)) {
    console.info("[figma] Asset export needs the fast node source (FIGMA_FAST_EXTRACT≠0); continuing without assets.");
    assets = false;
  }
  if (gateway instanceof FastFigmaNodeSource) gateway.exportAssets = assets;

  const nodeId = new URL(url).searchParams.get("node-id") ?? "page";
  progress.begin(`Extraction started · node ${nodeId} · assets ${assets ? "on" : "off"}`, EXTRACTION_STEPS);

  try {
    const session = await core.ensureSession();
    if (!session.ok) {
      const error = session.error as { code?: string; message?: string };
      throw new Error(`${error.code ?? "AUTHENTICATION_FAILED"}: ${error.message ?? "Figma session unavailable"}`);
    }
    progress.step("Figma session ready");

    // The library's own image/icon capture runs on every node; FastFigmaNodeSource
    // exports selectively after the tree is read instead (see exportAssets).
    const result = await core.getDesign(url, {
      image: { enabled: false, format: "PNG" },
      icons: { enabled: false }
    });

    if (!result.ok) {
      const error = result.error as { code?: string; message?: string };
      throw new Error(`${error.code ?? "EXTRACTION_FAILED"}: ${error.message ?? "Figma extraction failed"}`);
    }
    return result.value;
  } catch (error) {
    progress.finish(false, error instanceof Error ? error.message.split("\n")[0].slice(0, 160) : "");
    throw error;
  }
}

export interface AssetFile {
  nodeId: string;
  name: string;
  kind: "png" | "svg";
  file: string;
  width: number | null;
  height: number | null;
  data: Buffer;
}

const assetFileName = (name: string, id: string, ext: string) =>
  `${safeId(name).slice(0, 40)}-${id.replace(/[^a-zA-Z0-9]+/g, "-")}.${ext}`;

// Keep the JSON artifact safe to serialize: exported image/SVG data is pulled
// out into `files` (written next to the JSON by saveDesign) and each node gets
// an `asset: { kind, file }` reference instead.
export function normalizeDesign(raw: unknown, sourceUrl: string) {
  const data = raw as Record<string, unknown>;
  const roots = Array.isArray(data.nodes) ? data.nodes : [data];
  const files: AssetFile[] = [];

  const walk = (node: unknown): Record<string, unknown> => {
    const n = node as Record<string, unknown>;
    const styles = { ...((n.styles ?? {}) as Record<string, unknown>) };
    const children = Array.isArray(n.children) ? n.children : [];
    const type = String(n.type ?? "UNKNOWN");
    const name = String(n.name ?? "Unnamed");

    // Figma groups have no paint of their own. For a group, the Inspect panel
    // lists the colours used by its children, so keep them under a different
    // key instead of pretending they are the group's background.
    if (/^group$/i.test(type) && (styles.fills || styles.strokes)) {
      styles.descendantColors = { fills: styles.fills ?? [], strokes: styles.strokes ?? [] };
      delete styles.fills;
      delete styles.strokes;
      delete styles.strokeWeight;
      delete styles.cornerRadius;
    }

    // View-only extraction often can't read text content. Figma auto-names text
    // layers after their content, so fall back to the layer name and say so.
    let characters = (n.characters as string | null | undefined) ?? null;
    let charactersSource: string | undefined;
    if (/^text$/i.test(type)) {
      if (characters == null) {
        characters = name;
        charactersSource = "layer-name";
      } else {
        charactersSource = "measured";
      }
    }

    let asset: { kind: "png" | "svg"; file: string } | undefined;
    const size = (n.size ?? {}) as { width?: number | null; height?: number | null };
    const id = String(n.id ?? `node-${files.length}`);
    const image = n.image as Buffer | Uint8Array | null | undefined;
    const svg = n.svgCode as string | null | undefined;
    if (image && image.length) {
      asset = { kind: "png", file: assetFileName(name, id, "png") };
      files.push({ nodeId: id, name, ...asset, width: size.width ?? null, height: size.height ?? null, data: Buffer.from(image) });
    } else if (svg) {
      asset = { kind: "svg", file: assetFileName(name, id, "svg") };
      files.push({ nodeId: id, name, ...asset, width: size.width ?? null, height: size.height ?? null, data: Buffer.from(svg, "utf8") });
    }

    return {
      id: n.id ?? null,
      name,
      type,
      visible: n.visible ?? null,
      position: n.position ?? null,
      size: n.size ?? null,
      characters,
      ...(charactersSource ? { charactersSource } : {}),
      ...(asset ? { asset } : {}),
      styles,
      children: children.map(walk)
    };
  };

  const nodes = roots.map(walk);
  const design = {
    schemaVersion: "1.1",
    extractedAt: new Date().toISOString(),
    source: {
      url: sourceUrl,
      method: "browser-ui-extraction",
      library: "@figtools/core"
    },
    designName: data.name ?? "Figma design",
    pageId: data.id ?? null,
    // Filled in by saveDesign once the files are written.
    assets: [] as Omit<AssetFile, "data">[],
    nodes,
    extractionNotes: [
      "Values are limited to information exposed by Figma's interface to the signed-in account.",
      "Nodes with `asset` were exported from Figma: image layers as PNG, icon groups as SVG. Use the file instead of redrawing the node; its children are only listed for reference.",
      "Fetch asset files with the get_design_assets MCP tool, or GET /api/designs/<id>/assets/<file>.",
      "position.x/y are usually null with view-only access; infer layout from auto layout, sizes and layer order.",
      "Text with charactersSource 'layer-name' was taken from the layer name (Figma's default), not read from the canvas.",
      "styles.descendantColors on groups lists colours used inside the group; groups have no fill themselves.",
      "A missing property means it was not exposed by the extraction library for this node; it does not mean the design value is zero."
    ]
  };
  return { design, files };
}

export type NormalizedDesign = ReturnType<typeof normalizeDesign>["design"];