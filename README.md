# Figma Agent POC

```
figma-agent-poc/
├── backend/    Express API + Playwright extraction + MCP server  (see backend/README.md)
├── frontend/   React test UI: extract, preview, inspect, view AI-generated screens
└── .vscode/mcp.json   registers the MCP server with Copilot in this workspace
```

## First-time setup
```powershell
npm run install:all
npm run build:backend
npm run login          # sign in to Figma once in the Chromium window Playwright opens
```

## Test from the browser (2 terminals)
```powershell
npm run dev:backend    # http://localhost:4317
npm run dev:frontend   # http://localhost:5173
```
Paste a Figma frame link (right-click frame → Copy link to selection) and click **Extract**.

## Test with Copilot / Claude (MCP)
- **Copilot:** open this folder in VS Code → `.vscode/mcp.json` → click **Start** → Copilot Chat in Agent mode.
- **Claude Code:** `claude mcp add figma-design-context -- node <absolute path>/backend/dist/mcp/server.js`

Prompt:
> Use extract_design on <Figma URL>, then create `frontend/src/screens/LoginScreen.tsx`
> (default-export React component, inline styles) that matches the design exactly.

Generated screens appear in the frontend's **Generated screens** tab, next to the extracted preview.

## Extraction log
Every extraction (CLI, API, MCP) prints its progress in the terminal: each of the 8 steps with its duration,
and for node reading / asset export a live `done/total`, time spent and estimated time left. The MCP
`extract_design` tool also returns the log in its result.

```
[figma] ✓ [5/8] Layer tree mapped (213 nodes in frame) ........... 1.3s   (total 1m 26s)
[figma] … [6/8] Reading nodes  [██████░░░░░░░░░░] 80/213  38% · 52s spent · ~1m 27s left
```

## Speed
Measured on a 67-layer frame from a large file (cold → second run from the same server):

| | before | now |
|---|---|---|
| Whole extraction | 3m 12s | 2m 21s → **2m 03s** |
| Reading layers | 1.35 s/layer | 0.85 s/layer |

- The API and MCP servers keep one Figma tab open between extractions (closed after 15 min idle).
  Re-opening a file in that tab takes ~30 s instead of ~50 s. The CLI still uses a one-off browser.
- Already-extracted frames are served from MongoDB instantly; pass `"refresh": true` to re-extract.
- `FIGMA_PROFILE=1` logs per-layer timings (select / read / children) to find slow steps.

## Images and icons
Assets are exported by default (`--no-assets`, `"assets": false` or `FIGMA_EXPORT_ASSETS=0` to skip):
image layers → PNG, each outermost icon group (≤ 64 px, vectors only) → SVG, via Figma's own Export panel.
The files are stored in MongoDB (collection `figmaAgentAssets`), never on the server's disk; nodes in the JSON
carry `asset: { kind, file }`.

- CLI: `npm run extract --prefix backend -- "<figma url>" --id my-screen`
- API: `GET /api/designs/<id>/assets/<file>`
- MCP: `get_design_assets { id, files? }` returns each file (SVG as text, PNG as base64); the agent saves them
  into its own frontend project, e.g. `src/assets/<Screen>/`.

Some layers can't be exported for a view-only account (Figma never starts the download); they are listed
as `could not export` in the log and must be drawn by hand.
