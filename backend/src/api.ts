import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import { z } from "zod";
import { PORT } from "./config.js";
import { extractAndSave } from "./services/pipeline.js";
import { keepBrowserWarm } from "./services/warm-browser.js";
import { countNodes, DesignNotFoundError, listDesigns, readAssetFile, readDesign } from "./storage.js";
import { errorMessage, installProcessHandlers, logError } from "./logger.js";

installProcessHandlers("api");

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
      designName: result.design.designName,
      nodeCount: countNodes(result.design.nodes ?? []),
      assetCount: result.design.assets?.length ?? 0,
      design: result.design
    });
  } catch (error) {
    // Already logged with its stack by the pipeline.
    const message = errorMessage(error);
    const authRelated = /AUTHENTICATION|session|login/i.test(message);
    const dbRelated = !authRelated && /MongoDB|ECONNREFUSED|Server selection/i.test(message);
    return res.status(authRelated ? 401 : dbRelated ? 503 : 422).json({
      error: authRelated ? "FIGMA_LOGIN_REQUIRED" : dbRelated ? "DATABASE_UNAVAILABLE" : "FIGMA_EXTRACTION_FAILED",
      message,
      nextStep: authRelated
        ? "Sign-in did not complete. Retry the request and finish Figma sign-in in the browser window it opens (or run npm run login)."
        : dbRelated
          ? "Start MongoDB and check mongo_db_url in backend/.env."
          : "Check that this account can open the file and that the selected node exposes Inspect properties."
    });
  }
});

app.get("/api/designs", async (_req, res) => {
  try {
    res.json({ designs: await listDesigns() });
  } catch (error) {
    logError("api:listDesigns", error);
    res.status(503).json({ error: "DATABASE_UNAVAILABLE", message: errorMessage(error) });
  }
});

app.get("/api/designs/:id", async (req, res) => {
  try {
    res.json(await readDesign(req.params.id));
  } catch (error) {
    if (error instanceof DesignNotFoundError) return res.status(404).json({ error: "DESIGN_NOT_FOUND" });
    logError("api:readDesign", error, { id: req.params.id });
    res.status(503).json({ error: "DATABASE_UNAVAILABLE", message: errorMessage(error) });
  }
});

// Exported PNG/SVG files for a design (file names come from design.assets[].file), served from MongoDB.
app.get("/api/designs/:id/assets/:file", async (req, res) => {
  try {
    const asset = await readAssetFile(req.params.id, req.params.file);
    if (!asset) return res.status(404).json({ error: "ASSET_NOT_FOUND" });
    res.type(asset.kind === "svg" ? "image/svg+xml" : "image/png").send(asset.data);
  } catch (error) {
    logError("api:readAsset", error, { id: req.params.id, file: req.params.file });
    res.status(503).json({ error: "DATABASE_UNAVAILABLE", message: errorMessage(error) });
  }
});

// Anything the routes above did not handle (bad JSON body, unexpected throw): log it, answer in JSON.
app.use((error: unknown, req: Request, res: Response, _next: NextFunction) => {
  const status = (error as { status?: number }).status ?? 500;
  if (status >= 500) logError("api:unhandled", error, { method: req.method, path: req.path });
  if (res.headersSent) return;
  res.status(status).json({ error: status === 400 ? "INVALID_REQUEST" : "INTERNAL_ERROR", message: errorMessage(error) });
});

// Express 5 calls this on failure too (with the error); the "error" handler below reports that case.
const httpServer = app.listen(PORT, (error?: Error) => {
  if (!error) console.log(`Figma Agent API listening at http://localhost:${PORT}`);
});
httpServer.on("error", (error: NodeJS.ErrnoException) => {
  logError("api:listen", error, { port: PORT });
  if (error.code === "EADDRINUSE") console.error(`Port ${PORT} is already in use. Stop the other process or set PORT in backend/.env.`);
  process.exit(1);
});