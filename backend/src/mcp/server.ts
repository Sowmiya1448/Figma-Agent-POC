// MCP uses stdout for JSON-RPC messages. Any console.log/info from our code or
// from Playwright/@figtools would corrupt the protocol, so route them to stderr.
console.log = console.error;
console.info = console.error;
console.warn = console.error;

// All text the agent reads (guide, tool descriptions, prompt, result messages) is in
// ./prompts.ts. This file only wires the tools to the backend.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { DesignNotFoundError, listDesigns, readAssets, readDesign, writeAssetsToDir } from "../storage.js";
import { connectMongo } from "../db/mongo.js";
import { compactDesignJson } from "./compact.js";
import { extractAndSave } from "../services/pipeline.js";
import { keepBrowserWarm } from "../services/warm-browser.js";
import { progress } from "../services/progress.js";
import { ensureFigmaLogin, hasFigmaSession, isFigmaLoginInProgress, loginToFigma } from "../services/figma.js";
import { CODE_GENERATION_GUIDE, MESSAGES, PROMPTS, TOOLS } from "./prompts.js";
import { errorMessage, installProcessHandlers, logError } from "../logger.js";

// A crash here drops the agent's connection with no explanation: log anything that escapes.
installProcessHandlers("mcp");

const text = (value: string) => ({ type: "text" as const, text: value });
const guide = () => text(CODE_GENERATION_GUIDE);
const designJson = (design: Record<string, unknown>) => text(`${MESSAGES.designJsonHeader}\n${compactDesignJson(design)}`);
const errorResult = (value: string) => ({ isError: true, content: [text(value)] });

/** Tool error result + a log line with the tool name and its inputs. */
function toolError(tool: string, error: unknown, message: string, context?: Record<string, unknown>) {
  logError(`mcp:${tool}`, error, context);
  return errorResult(message);
}

// Long-running server: reuse one Figma browser between extractions.
keepBrowserWarm(true);

// Connect to MongoDB now, so the first tool call does not wait for it.
// A failure is only logged: each tool connects again and reports the error itself.
void connectMongo().catch((error) => logError("mcp:startup:mongo", error));

// First connection without a saved session: open the Figma sign-in browser right
// away, so the user signs in once instead of running `npm run login` by hand.
// FIGMA_AUTO_LOGIN=0 turns this off (sign-in then happens on the first extraction).
if (process.env.FIGMA_AUTO_LOGIN !== "0" && !(await hasFigmaSession())) {
  console.info("[figma-auth] No saved Figma session; opening the sign-in browser.");
  void ensureFigmaLogin()
    .then((r) =>
      console.info(r.ok ? "[figma-auth] Figma session is ready." : "[figma-auth] Startup sign-in did not complete.")
    )
    .catch((error) => logError("mcp:startup:login", error));
}

const server = new McpServer({
  name: "figma-design-context",
  version: "0.3.0"
});

/** Write a design's assets to `dir` and describe the result for the agent. */
async function writeAssetsText(id: string, dir: string, only?: string[]) {
  const { dir: target, files } = await writeAssetsToDir(id, dir, only);
  const ok = files.filter((f) => f.path);
  const failed = files.filter((f) => !f.path).map((f) => `${f.file} (${f.error})`);
  const list = ok.map((f) => `${f.file} (node ${f.nodeId}, ${f.width ?? "?"}x${f.height ?? "?"})`).join(", ");
  return MESSAGES.assetsWritten(ok.length, target, list) + (failed.length ? MESSAGES.assetsNotWritten(failed.join(", ")) : "");
}

// ── extract_design ──────────────────────────────────────────────────────────
const extractArgs = TOOLS.extract_design.args;
server.tool(
  "extract_design",
  TOOLS.extract_design.description,
  {
    figmaUrl: z.string().url().describe(extractArgs.figmaUrl),
    designId: z.string().min(1).max(100).optional().describe(extractArgs.designId),
    refresh: z.boolean().optional().describe(extractArgs.refresh),
    assets: z.boolean().optional().describe(extractArgs.assets),
    assetsDir: z.string().min(1).optional().describe(extractArgs.assetsDir)
  },
  async ({ figmaUrl, designId, refresh, assets, assetsDir }) => {
    if (!new URL(figmaUrl).hostname.endsWith("figma.com")) return errorResult(MESSAGES.notFigmaUrl);

    let result: Awaited<ReturnType<typeof extractAndSave>>;
    try {
      result = await extractAndSave(figmaUrl, { designId, refresh, assets });
    } catch (error) {
      // Already logged with its stack by the pipeline; only the agent's message is built here.
      const message = errorMessage(error);
      const hint = /AUTHENTICATION|session|login/i.test(message)
        ? MESSAGES.loginHint
        : /MongoDB|ECONNREFUSED|Server selection/i.test(message)
          ? MESSAGES.databaseHint
          : MESSAGES.extractionHint;
      return errorResult(MESSAGES.extractionFailed(message, hint));
    }

    // The design is saved at this point; a problem below must not throw that work away.
    const assetCount = (result.design.assets ?? []).length;
    const header = result.cached
      ? MESSAGES.reusedDesign(result.id, result.design.extractedAt)
      : MESSAGES.savedDesign(result.id, progress.lines.join("\n"));
    let assetText: string;
    if (!assetCount) assetText = MESSAGES.noAssets;
    else if (!assetsDir) assetText = MESSAGES.askForAssets(assetCount, result.id);
    else {
      try {
        assetText = await writeAssetsText(result.id, assetsDir);
      } catch (error) {
        logError("mcp:extract_design:writeAssets", error, { designId: result.id, assetsDir });
        assetText = `${MESSAGES.assetsWriteFailed(assetsDir, errorMessage(error))} ${MESSAGES.askForAssets(assetCount, result.id)}`;
      }
    }
    try {
      return { content: [text(`${header}\n${assetText}`), guide(), designJson(result.design)] };
    } catch (error) {
      return toolError("extract_design", error, MESSAGES.responseFailed(result.id, errorMessage(error)), {
        designId: result.id
      });
    }
  }
);

// ── figma_login ─────────────────────────────────────────────────────────────
server.tool(
  "figma_login",
  TOOLS.figma_login.description,
  {
    force: z.boolean().optional().describe(TOOLS.figma_login.args.force)
  },
  async ({ force }) => {
    let result: Awaited<ReturnType<typeof loginToFigma>>;
    try {
      if (!force && !isFigmaLoginInProgress() && (await hasFigmaSession())) {
        return { content: [text(MESSAGES.sessionExists)] };
      }
      result = force ? await loginToFigma() : await ensureFigmaLogin();
    } catch (error) {
      return toolError("figma_login", error, MESSAGES.loginFailed(errorMessage(error)), { force });
    }
    return result.ok ? { content: [text(MESSAGES.loginComplete)] } : errorResult(MESSAGES.loginIncomplete);
  }
);

// ── list_designs ────────────────────────────────────────────────────────────
server.tool("list_designs", TOOLS.list_designs.description, {}, async () => {
  try {
    return { content: [text(JSON.stringify(await listDesigns(), null, 2))] };
  } catch (error) {
    return toolError("list_designs", error, MESSAGES.listFailed(errorMessage(error)));
  }
});

// ── get_design ──────────────────────────────────────────────────────────────
server.tool(
  "get_design",
  TOOLS.get_design.description,
  { id: z.string().min(1).describe(TOOLS.get_design.args.id) },
  async ({ id }) => {
    try {
      return { content: [guide(), designJson(await readDesign(id))] };
    } catch (error) {
      if (error instanceof DesignNotFoundError) return errorResult(MESSAGES.designNotFound(id));
      return toolError("get_design", error, MESSAGES.readFailed(id, errorMessage(error)), { id });
    }
  }
);

// ── get_design_assets ───────────────────────────────────────────────────────
const assetArgs = TOOLS.get_design_assets.args;
server.tool(
  "get_design_assets",
  TOOLS.get_design_assets.description,
  {
    id: z.string().min(1).describe(assetArgs.id),
    files: z.array(z.string()).optional().describe(assetArgs.files),
    outputDir: z.string().min(1).optional().describe(assetArgs.outputDir)
  },
  async ({ id, files, outputDir }) => {
    try {
      if (outputDir) return { content: [text(await writeAssetsText(id, outputDir, files))] };

      const assets = await readAssets(id, files);
      if (!assets.length) return { content: [text(MESSAGES.noAssetsForDesign(id, !!files?.length))] };
      const rows = assets.map(({ data, ...a }) => ({
        ...a,
        encoding: a.kind === "svg" ? "utf8" : "base64",
        content: data ? (a.kind === "svg" ? data.toString("utf8") : data.toString("base64")) : null
      }));
      return { content: [text(MESSAGES.inlineAssets(rows.length, id)), text(JSON.stringify(rows))] };
    } catch (error) {
      if (error instanceof DesignNotFoundError) return errorResult(MESSAGES.designNotFound(id));
      return toolError("get_design_assets", error, MESSAGES.assetsFailed(errorMessage(error)), {
        id,
        outputDir,
        files: files?.length
      });
    }
  }
);

// ── figma_to_code prompt ────────────────────────────────────────────────────
const promptArgs = PROMPTS.figma_to_code.args;
server.prompt(
  "figma_to_code",
  PROMPTS.figma_to_code.description,
  {
    figmaUrl: z.string().describe(promptArgs.figmaUrl),
    outputPath: z.string().optional().describe(promptArgs.outputPath)
  },
  ({ figmaUrl, outputPath }) => ({
    messages: [{ role: "user", content: text(PROMPTS.figma_to_code.text(figmaUrl, outputPath)) }]
  })
);

try {
  await server.connect(new StdioServerTransport());
  console.info("[mcp] figma-design-context server ready.");
} catch (error) {
  logError("mcp:startup:connect", error);
  process.exit(1);
}
