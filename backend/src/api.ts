import express from "express";
import cors from "cors";
import { z } from "zod";
import { PORT } from "./config.js";
import { extractAndSave } from "./services/pipeline.js";
import { keepBrowserWarm } from "./services/warm-browser.js";
import { assetPath, listDesigns, readDesign } from "./storage.js";

// Long-running server: reuse one Figma browser between extractions.
keepBrowserWarm(true);

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

const extractSchema = z.object({
  figmaUrl: z.string().url().refine((value) => {
    try { return new URL(value).hostname.endsWith("figma.com"); } catch { return false; }
  }, "Please provide a valid figma.com URL"),
  designId: z.string().min(1).max(100).optional(),
  refresh: z.boolean().optional(),
  assets: z.boolean().optional()
});

app.get("/health", (_req, res) => res.json({ ok: true, service: "figma-agent-poc" }));

app.post("/api/design/extract", async (req, res) => {
  const parsed = extractSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "INVALID_REQUEST", details: parsed.error.flatten() });
  }

  try {
    const result = await extractAndSave(parsed.data.figmaUrl, parsed.data);
    return res.status(result.cached ? 200 : 201).json({
      ok: true,
      cached: result.cached,
      id: result.id,
      filePath: result.filePath,
      designName: result.design.designName,
      nodeCount: countTree(result.design.nodes ?? []),
      assetCount: result.design.assets?.length ?? 0,
      design: result.design
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown extraction error";
    const authRelated = /AUTHENTICATION|session|login/i.test(message);
    return res.status(authRelated ? 401 : 422).json({
      error: authRelated ? "FIGMA_LOGIN_REQUIRED" : "FIGMA_EXTRACTION_FAILED",
      message,
      nextStep: authRelated
        ? "Run npm run login and complete Figma sign-in in the opened browser."
        : "Check that this account can open the file and that the selected node exposes Inspect properties."
    });
  }
});

app.get("/api/designs", async (_req, res) => res.json({ designs: await listDesigns() }));

app.get("/api/designs/:id", async (req, res) => {
  try {
    res.json(await readDesign(req.params.id));
  } catch {
    res.status(404).json({ error: "DESIGN_NOT_FOUND" });
  }
});

// Exported PNG/SVG files for a design (file names come from design.assets[].file).
app.get("/api/designs/:id/assets/:file", (req, res) => {
  const filePath = assetPath(req.params.id, req.params.file);
  if (!filePath) return res.status(400).json({ error: "INVALID_ASSET_NAME" });
  res.sendFile(filePath, (err) => {
    if (err && !res.headersSent) res.status(404).json({ error: "ASSET_NOT_FOUND" });
  });
});

function countTree(nodes: unknown[]): number {
  return nodes.reduce<number>((sum, value) => {
    const node = value as { children?: unknown[] };
    return sum + 1 + countTree(node.children ?? []);
  }, 0);
}

app.listen(PORT, () => {
  console.log(`Figma Agent API listening at http://localhost:${PORT}`);
});