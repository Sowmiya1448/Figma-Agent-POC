// MCP uses stdout for JSON-RPC messages. Any console.log/info from our code or
// from Playwright/@figtools would corrupt the protocol, so route them to stderr.
console.log = console.error;
console.info = console.error;
console.warn = console.error;

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import fs from "node:fs/promises";
import path from "node:path";
import { assetDir, copyAssetsTo, listDesigns, readDesign, type AssetEntry } from "../storage.js";
import { extractAndSave } from "../services/pipeline.js";
import { keepBrowserWarm } from "../services/warm-browser.js";
import { progress } from "../services/progress.js";
import { codegenGuide } from "./codegen.js";

const guide = () => ({ type: "text" as const, text: codegenGuide() });

// Long-running server: reuse one Figma browser between extractions.
keepBrowserWarm(true);

const server = new McpServer({
  name: "figma-design-context",
  version: "0.3.0"
});

server.tool(
  "extract_design",
  "Extract a Figma frame/node from a figma.com URL using the signed-in browser session " +
    "(view access is enough), normalize it to JSON, save it locally, and return it. " +
    "Use a URL that contains node-id pointing to a single frame. Takes 1-3 minutes on first extraction. " +
    "Also returns instructions for generating the React screen.",
  {
    figmaUrl: z.string().url().describe("figma.com design URL, ideally with ?node-id=..."),
    designId: z.string().min(1).max(100).optional().describe("Optional ID to save the design under"),
    refresh: z
      .boolean()
      .optional()
      .describe("Set true only if the user says the Figma design changed. Default reuses the saved copy."),
    assets: z
      .boolean()
      .optional()
      .describe("Export image layers as PNG and icons as SVG (default true). Adds ~3-5 s per asset.")
  },
  async ({ figmaUrl, designId, refresh, assets }) => {
    if (!new URL(figmaUrl).hostname.endsWith("figma.com")) {
      return { isError: true, content: [{ type: "text", text: "Please provide a figma.com URL." }] };
    }
    try {
      const result = await extractAndSave(figmaUrl, { designId, refresh, assets });
      const assetList = result.design.assets ?? [];
      const header = result.cached
        ? `Reused saved design '${result.id}' (extracted ${result.design.extractedAt}); Figma was not contacted. ` +
          "Call again with refresh: true if the design has changed."
        : `Saved design '${result.id}' to ${result.filePath}.\n\nExtraction log:\n${progress.lines.join("\n")}`;
      const assetText = assetList.length
        ? `${assetList.length} exported assets (PNG images, SVG icons). Call get_design_assets with id '${result.id}' ` +
          "and copyTo set to the screen's assets folder, then use those files instead of redrawing icons/images."
        : "No exported assets for this design.";
      return {
        content: [
          { type: "text", text: `${header}\n${assetText}\nFull JSON follows.` },
          { type: "text", text: JSON.stringify(result.design, null, 2) },
          guide()
        ]
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const hint = /AUTHENTICATION|session|login/i.test(message)
        ? "The Figma browser session is missing or expired. Ask the user to run `npm run login` in the project folder."
        : "Check the account can open this file, and try a URL pointing to a smaller single frame.";
      return { isError: true, content: [{ type: "text", text: `Extraction failed: ${message}\n${hint}` }] };
    }
  }
);

server.tool(
  "list_designs",
  "List locally extracted Figma design snapshots.",
  {},
  async () => ({
    content: [{ type: "text", text: JSON.stringify(await listDesigns(), null, 2) }]
  })
);

server.tool(
  "get_design",
  "Read a locally stored Figma design snapshot by its ID (no Figma call).",
  { id: z.string().min(1) },
  async ({ id }) => {
    try {
      const design = await readDesign(id);
      return { content: [{ type: "text", text: JSON.stringify(design, null, 2) }, guide()] };
    } catch {
      return { isError: true, content: [{ type: "text", text: `Design '${id}' was not found. Call list_designs first.` }] };
    }
  }
);

server.tool(
  "get_design_assets",
  "List the PNG images and SVG icons exported from a saved Figma design, and optionally copy them into " +
    "a folder of this workspace (e.g. frontend/src/screens/Login/assets) so generated code can import them. " +
    "Each asset is tied to a design node by nodeId; that node carries `asset: { kind, file }` in the design JSON.",
  {
    id: z.string().min(1).describe("Design ID from extract_design or list_designs"),
    copyTo: z
      .string()
      .optional()
      .describe("Workspace-relative folder to copy the files into. Omit to only list them."),
    includeSvgMarkup: z
      .boolean()
      .optional()
      .describe("Also return each SVG's markup inline (useful for inline <svg> components).")
  },
  async ({ id, copyTo, includeSvgMarkup }) => {
    try {
      const design = await readDesign(id);
      const assets: AssetEntry[] = design.assets ?? [];
      if (!assets.length) {
        return {
          content: [
            {
              type: "text",
              text: `Design '${id}' has no exported assets. Run extract_design with refresh: true (assets default to on) to export them.`
            }
          ]
        };
      }
      let where = `Files are stored in ${assetDir(id)}.`;
      if (copyTo) {
        const copied = await copyAssetsTo(id, copyTo);
        where = `Copied ${copied.assets.length} files to ${copied.dest}. Import them relative to that folder.`;
      }
      const rows = await Promise.all(
        assets.map(async (a) => ({
          ...a,
          ...(includeSvgMarkup && a.kind === "svg"
            ? { svg: await fs.readFile(path.join(assetDir(id), a.file), "utf8") }
            : {})
        }))
      );
      return { content: [{ type: "text", text: `${where}\n${JSON.stringify(rows, null, 2)}` }] };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { isError: true, content: [{ type: "text", text: `get_design_assets failed: ${message}` }] };
    }
  }
);

server.prompt(
  "figma_to_code",
  "Turn a Figma frame into a React screen.",
  {
    figmaUrl: z.string().describe("Figma frame URL (Copy link to selection)"),
    outputPath: z.string().optional().describe("Where to write the files, e.g. frontend/src/screens/Login")
  },
  ({ figmaUrl, outputPath }) => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text:
            `Call the extract_design tool with figmaUrl "${figmaUrl}". ` +
            `Then build that screen in React, following the CODE GENERATION GUIDE it returns, ` +
            `matching the Figma design as closely as possible` +
            (outputPath ? ` and write the files to ${outputPath}` : "") +
            `. Finally, list any values that were missing from the extraction and what you assumed.`
        }
      }
    ]
  })
);

const transport = new StdioServerTransport();
await server.connect(transport);
