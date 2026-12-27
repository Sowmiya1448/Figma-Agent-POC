// ─────────────────────────────────────────────────────────────────────────────
// ALL TEXT THE AGENT READS LIVES IN THIS FILE.
//
//   1. CODE_GENERATION_GUIDE  how to turn the design JSON into a React screen
//   2. TOOLS                  each MCP tool's description + its argument descriptions
//   3. PROMPTS                the figma_to_code prompt (one-step workflow)
//   4. MESSAGES               instructions returned inside tool results
//
// server.ts only wires these up; edit the wording here.
// After editing: `npm run build` in backend/, then reconnect the MCP server.
// Inside a `template string`, write \` for a literal backtick and \${ for a literal ${.
// ─────────────────────────────────────────────────────────────────────────────

// ── 1. CODE GENERATION GUIDE ────────────────────────────────────────────────
// Returned with every extract_design and get_design result, before the JSON.
// Read on every extraction: keep it short, ordered and unambiguous.

export const CODE_GENERATION_GUIDE = `CODE GENERATION GUIDE — build the Figma frame as a React screen that matches it pixel for pixel.

WORKFLOW (do these in order, no extra exploration needed)
1. Pick <ScreenName>: PascalCase from the design's purpose (e.g. ExamflowMyGoals), not from generic layer names.
2. Assets: if the design lists assets and they are not on disk yet, call get_design_assets with
   outputDir "frontend/src/screens/<ScreenName>/assets". The server writes the files; you only import them.
   (extract_design with assetsDir does the same in one call.)
3. Write frontend/src/screens/<ScreenName>/<ScreenName>.tsx and <ScreenName>.module.scss (see OUTPUT).
4. Check every item in FINAL CHECK, then report what was missing from the JSON and what you assumed.

HOW TO READ THE JSON
- nodes[0] is the frame. Each node: id, name, type, size {width,height} in px, styles, children, and for
  TEXT nodes "characters". A value that is absent was not exposed by Figma — never treat it as 0 or "none".
- visible: false -> do not render the node.
- Nodes with asset {kind, file}: render the exported file (<img src={importedFile}> at the node's size).
  Do NOT rebuild its children; they are listed for reference only. Image/icon nodes WITHOUT an asset get a
  placeholder of the exact size plus a // TODO comment.
- position.x/y are usually absent (view-only access). Derive layout from auto layout, sizes and child order.
  Use position: absolute only when children clearly overlap.
- styles.descendantColors (on GROUP nodes) = colours used by the group's children. A group has no
  background or border of its own; apply those colours to the children.
- charactersSource "layer-name" = text copied from the layer name, not read from the canvas. Use it, but
  if it looks like a generic name ("Text", "Frame 12") use sensible copy and note it as assumed.

STYLE MAPPING (JSON -> CSS)
- flow "Horizontal" -> display:flex; flex-direction:row.  flow "Vertical" -> flex-direction:column.
  itemSpacing -> gap.  paddingTop/Right/Bottom/Left -> padding (px).
- widthSizing/heightSizing: "Fixed" -> exact px; "Hug" -> fit content (no width/height); "Fill" -> flex:1 along
  the parent's flow axis, align-self:stretch across it. The root frame uses its exact size.width.
- fills: [{color:{hex,a}}] -> background (rgba if a<1). Several fills = layered background: list them top-first
  in one background shorthand. On TEXT nodes fills[0] is the text colour.
- strokes + strokeWeight -> border (strokeSide "Inside" -> box-sizing:border-box; a single side -> border-<side>).
- cornerRadius -> border-radius.  opacity -> opacity.  blendMode other than "Normal"/"Pass through" -> mix-blend-mode.
- effects "Drop shadow" -> box-shadow: x y blur spread color; "Inner shadow" -> inset box-shadow;
  "Layer blur" -> filter: blur(); "Background blur" -> backdrop-filter: blur(). Missing numbers: use a subtle
  default and add a // TODO.
- typography: fontFamily, fontWeight, fontSize px, lineHeightPx -> line-height px (or lineHeightPercent),
  letterSpacing px, textAlignHorizontal -> text-align, textCase -> text-transform, textDecoration -> text-decoration.
- styleName on a paint/typography = the Figma style or token name. Keep the exact hex, and add the name as a
  CSS comment (e.g. color: #1A73E8; /* Primary/500 */).

OUTPUT (frontend/src/screens/<ScreenName>/ — picked up by the demo UI automatically)
- <ScreenName>.tsx: React + TypeScript function component, default export, plus
    export const figmaUrl = "<the Figma URL>";
  Semantic elements (<header>, <nav>, <main>, <form>, <label>, <input>, <button>, <ul>/<li>), alt text on images.
- <ScreenName>.module.scss: all styles; class names by role (card, title, primaryButton), never "frame133656".
- assets/: the files written in step 2, imported with relative paths (import logo from "./assets/<file>").
- Repeated structures (list rows, cards, identical inputs) -> map over a data array or one small component.
- Fonts: if fontFamily is not a system font, add a single @import from Google Fonts at the top of the SCSS.

FINAL CHECK
- Root width/height, every colour (hex + alpha), radius, padding, gap, font size/weight/line-height come from
  the JSON — nothing invented where a value exists.
- Every node with an asset uses its file; no hand-drawn SVG copies of exported icons.
- Hidden nodes are not rendered; all visible text appears with the exact characters.
- The component compiles (TypeScript, valid imports) and needs no props to render.
`;

// ── 2. TOOLS ────────────────────────────────────────────────────────────────
// `description` tells the agent WHEN and HOW to call the tool; `args` describe each input.

const ASSETS_DIR =
  "Folder to write the exported PNG/SVG files into, e.g. frontend/src/screens/<ScreenName>/assets " +
  "(absolute, or relative to the project root). The server writes the files itself: no base64 to handle.";

export const TOOLS = {
  extract_design: {
    description:
      "Extract a Figma frame from a figma.com URL (view access is enough) and return its layer tree as compact " +
      "JSON together with the CODE GENERATION GUIDE for building it as a React screen. Saved copies are reused " +
      "instantly; a first extraction takes about 1-3 minutes. Use a URL with ?node-id= pointing to one frame. " +
      "Pass assetsDir to also write the exported images/icons into the frontend in the same call.",
    args: {
      figmaUrl: "figma.com design URL, ideally with ?node-id=...",
      designId: "Optional ID to save the design under",
      refresh: "Set true only if the user says the Figma design changed. Default reuses the saved copy.",
      assets: "Export image layers as PNG and icons as SVG (default true). Adds ~3-5 s per asset.",
      assetsDir: ASSETS_DIR
    }
  },
  figma_login: {
    description:
      "Sign in to Figma. Opens the user's Chrome/Edge on the Figma login page and waits (up to 5 minutes) until the " +
      "user finishes signing in, then saves the session. Tell the user a browser window opened for Figma sign-in. " +
      "Normally not needed: extract_design signs in automatically when there is no session. Use force: true to " +
      "switch accounts or when extraction reports an expired session.",
    args: {
      force: "Sign in again even if a saved session exists"
    }
  },
  list_designs: {
    description: "List extracted Figma design snapshots stored in MongoDB.",
    args: {}
  },
  get_design: {
    description: "Read a Figma design snapshot stored in MongoDB by its ID (no Figma call).",
    args: {
      id: "Design ID from extract_design or list_designs"
    }
  },
  get_design_assets: {
    description:
      "Save the PNG images and SVG icons exported from a saved Figma design into the frontend, so the screen can " +
      "import them. Pass outputDir (recommended): the server writes the files and returns their paths. Without " +
      "outputDir the file contents are returned inline (SVG text, PNG base64) for you to write yourself. Each asset " +
      "belongs to the design node whose JSON carries `asset: { kind, file }`.",
    args: {
      id: "Design ID from extract_design or list_designs",
      files: "Only these file names (from design.assets[].file). Omit for all.",
      outputDir: ASSETS_DIR
    }
  }
} as const;

// ── 3. PROMPTS ──────────────────────────────────────────────────────────────

export const PROMPTS = {
  figma_to_code: {
    description: "Turn a Figma frame into a React screen.",
    args: {
      figmaUrl: "Figma frame URL (Copy link to selection)",
      outputPath: "Where to write the files, e.g. frontend/src/screens/Login"
    },
    text(figmaUrl: string, outputPath?: string) {
      const folder = outputPath ?? "frontend/src/screens/<ScreenName>";
      return (
        `Build the Figma frame ${figmaUrl} as a React screen in ${folder}` +
        (outputPath ? "" : " (choose <ScreenName> from the design's purpose, PascalCase)") +
        ".\n" +
        (outputPath
          ? `1. Call extract_design with figmaUrl "${figmaUrl}" and assetsDir "${folder}/assets".\n`
          : `1. Call extract_design with figmaUrl "${figmaUrl}". Pick <ScreenName>, then (if it lists assets) call ` +
            `get_design_assets with outputDir "frontend/src/screens/<ScreenName>/assets", using the real name.\n`) +
        "2. Follow the CODE GENERATION GUIDE it returns exactly: use the JSON's real values, import the written " +
        "asset files, and match the design pixel for pixel.\n" +
        "3. Write the .tsx and .module.scss files, run through the guide's FINAL CHECK, then list the values that " +
        "were missing from the extraction and what you assumed."
      );
    }
  }
} as const;

// ── 4. MESSAGES ─────────────────────────────────────────────────────────────
// Text inside tool results that tells the agent what to do next.

export const MESSAGES = {
  // Headers for the design JSON block.
  designJsonHeader: "DESIGN JSON (compact; absent = not exposed):",

  // extract_design
  notFigmaUrl: "Please provide a figma.com URL.",
  extractionFailed: (message: string, hint: string) => `Extraction failed: ${message}\n${hint}`,
  loginHint:
    "The Figma session is missing or expired. Call the figma_login tool: it opens a browser window where the user " +
    "signs in to Figma (Google sign-in works). Tell the user to complete sign-in there, then retry extract_design.",
  databaseHint: "The design database is unreachable. Tell the user to start MongoDB and check mongo_db_url in backend/.env.",
  extractionHint: "Check the account can open this file, and try a URL pointing to a smaller single frame.",
  reusedDesign: (id: string, extractedAt: unknown) =>
    `Reused saved design '${id}' (extracted ${extractedAt}); Figma was not contacted. ` +
    "Call again with refresh: true if the design has changed.",
  savedDesign: (id: string, log: string) => `Saved design '${id}' to MongoDB.\n\nExtraction log:\n${log}`,
  noAssets: "No exported assets for this design.",
  askForAssets: (count: number, id: string) =>
    `${count} exported assets (PNG images, SVG icons). Call get_design_assets with id '${id}' ` +
    "and outputDir set to the screen's assets folder, then use them instead of redrawing icons/images.",
  assetsWriteFailed: (dir: string, message: string) => `Could not write the assets to ${dir}: ${message}.`,
  responseFailed: (id: string, message: string) =>
    `Design '${id}' was saved, but building the response failed: ${message}. Try get_design.`,

  // Assets written to disk (extract_design assetsDir / get_design_assets outputDir)
  assetsWritten: (count: number, dir: string, list: string) =>
    `Wrote ${count} asset file${count === 1 ? "" : "s"} to ${dir}: ${list}. ` +
    'Import them with relative paths, e.g. import icon from "./assets/<file>".',
  assetsNotWritten: (list: string) => ` Not written (use a placeholder of the node's size): ${list}.`,

  // get_design_assets without outputDir
  noAssetsForDesign: (id: string, filtered: boolean) =>
    `Design '${id}' has no exported assets${filtered ? " with those file names" : ""}. ` +
    "Run extract_design with refresh: true (assets default to on) to export them.",
  inlineAssets: (count: number, id: string) =>
    `${count} assets for design '${id}'. Write each one to frontend/src/screens/<ScreenName>/assets/<file>: ` +
    "SVG `content` is the file text as is; PNG `content` is base64, decode it to bytes. Then import the files " +
    "in the screen instead of redrawing those nodes. (Calling again with outputDir writes them for you.)",
  assetsFailed: (message: string) => `get_design_assets failed: ${message}`,

  // figma_login
  sessionExists: "A saved Figma session already exists. Use force: true to sign in again.",
  loginComplete: "Figma sign-in complete; the session is saved. You can call extract_design now.",
  loginIncomplete:
    "Figma sign-in did not complete (the window was closed or it timed out). " +
    "Ask the user whether to try again, then call figma_login again.",
  loginFailed: (message: string) =>
    `Figma sign-in failed: ${message}. Check that Google Chrome or Microsoft Edge is installed.`,

  // list_designs / get_design
  designNotFound: (id: string) => `Design '${id}' was not found. Call list_designs first.`,
  listFailed: (message: string) => `Could not list designs: ${message}`,
  readFailed: (id: string, message: string) => `Could not read design '${id}': ${message}`
} as const;
