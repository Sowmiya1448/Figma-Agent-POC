# Figma Agent POC (View-access browser extraction)

A starter project to test whether a signed-in, view-only Figma account can expose useful design information through Figma's own UI. It uses `@figtools/core` (Playwright browser automation), saves normalized JSON to MongoDB, exposes an HTTP API, and provides an MCP server for Copilot/Claude-style clients.

> **Important:** This does not bypass Figma permissions, authentication, organisation policy, or usage restrictions. It only attempts to read information that Figma renders to the signed-in account. The extraction library is third-party and may break when Figma changes its UI. Test with a file you are authorised to access.

## Requirements

- Node.js 20+
- A Figma account with permission to open the target file
- Internet access for npm installation and Figma sign-in
- A MongoDB server; put its URL in `backend/.env` as `mongo_db_url=mongodb://localhost:27017/figmaAgent`

## Setup (Windows PowerShell)

```powershell
cd figma-agent-poc
npm install
npx playwright install chromium
npm run db:init      # create the `figmaAgent` + `figmaAgentAssets` collections and indexes
```

## Step 1 — Sign in

**With the MCP server you don't need to do this by hand.** When an agent connects and no session is saved, the server opens the Figma sign-in browser right away. If the session expires later, `extract_design` opens it again. The agent can also call the `figma_login` tool (`force: true` switches accounts). Set `FIGMA_AUTO_LOGIN=0` to skip the sign-in when the agent connects, and `FIGMA_LOGIN_TIMEOUT_MS` to change how long it waits (default 5 minutes).

To sign in manually instead:

```powershell
npm run login
```

A Chromium browser opens. Sign in to Figma yourself (including SSO if applicable). Wait for the script to confirm that the session is ready.

The library stores a browser session under your user profile at `~/.figma-scraper/session.json`. Treat this file like a password:
- Never commit it to Git.
- Never send it to anyone.
- Do not paste its contents into ChatGPT, Copilot, tickets, or chat.
- Sign out/revoke the session if you think it has been exposed.

## Step 2 — Start the API

```powershell
npm run dev
```

Health check: `http://localhost:4317/health`

## Step 3 — Extract one Figma screen

Use PowerShell:

```powershell
$body = @{
  figmaUrl = "https://www.figma.com/design/FILE_KEY/Design-Name?node-id=1-23"
  designId = "exam-section-dashboard"
} | ConvertTo-Json

Invoke-RestMethod `
  -Uri "http://localhost:4317/api/design/extract" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

Or use curl:

```bash
curl -X POST http://localhost:4317/api/design/extract \
  -H "Content-Type: application/json" \
  -d '{"figmaUrl":"https://www.figma.com/design/FILE_KEY/Design-Name?node-id=1-23","designId":"exam-section-dashboard"}'
```

The design JSON is stored in MongoDB (collection `figmaAgent`, `designId: "exam-section-dashboard"`). Exported PNG/SVG assets are stored in the `figmaAgentAssets` collection.

If the URL has no `node-id`, the library documentation says it resolves the active page. For the first test, use a URL that points to one specific frame or node.

## Step 4 — Inspect stored designs

- `GET http://localhost:4317/api/designs`
- `GET http://localhost:4317/api/designs/exam-section-dashboard`

## Step 5 — Connect the MCP server

Build first:

```powershell
npm run build
```

Example VS Code MCP configuration (adjust the absolute path):

```json
{
  "servers": {
    "figma-design-context": {
      "type": "stdio",
      "command": "node",
      "args": [
        "C:/path/to/figma-agent-poc/dist/mcp/server.js"
      ]
    }
  }
}
```

The MCP server exposes:
- `extract_design` — extract a Figma frame (or reuse the saved copy) and return compact JSON + the code-generation guide. `assetsDir` also writes the exported PNG/SVG files into that folder in the same call.
- `get_design_assets` — with `outputDir`, writes a design's PNG/SVG files into that folder and returns their paths; without it, returns the contents inline (SVG text, PNG base64).
- `figma_login` — open the Figma sign-in browser (`force: true` to sign in again).
- `list_designs` — list design snapshots stored in MongoDB
- `get_design` — retrieve a design snapshot by ID (compact JSON + guide)
- prompt `figma_to_code` — the whole Figma-to-React workflow in one step.

Saved designs are reused; Figma is only contacted for new frames or `refresh: true`. MCP responses use a compact JSON view: no indentation, and null/empty values and `extractionNotes` dropped, because the guide covers them. That is about 75% smaller, so agents read it faster. The REST API still returns the full design. Relative `assetsDir`/`outputDir` paths resolve against the server's working directory (the repo root when started from `.mcp.json`).

All text the agent reads lives in one file, `src/mcp/prompts.ts`: the code-generation guide, tool descriptions, the `figma_to_code` prompt and the messages in tool results. Edit wording there.

After changing backend code, run `npm run build` again and reconnect the MCP server.

## Step 6 — Compare accuracy

For one selected frame, compare the extracted JSON with Figma's Inspect panel:

| Check | Expected result |
|---|---|
| Frame/layer names | Match visible layer names |
| Width and height | Match Inspect |
| X/Y position | Match where exposed |
| Fill and stroke | Match colour values where exposed |
| Typography | Match family, weight, size, line height where exposed |
| Padding and item spacing | Match where Figma exposes auto-layout details |
| Nested children | Same visible hierarchy |
| Components | Check whether component metadata is present |

Record each property as:
- `measured`: directly returned by the extractor
- `inferred`: estimated or derived by a later AI/normalizer step
- `missing`: not exposed by the current extraction method

Do not treat missing values as zero or assume inferred values are exact.

## Known limitations

1. This is a feasibility POC, not a production-ready scraper.
2. Browser UI automation can be slower and more fragile than a supported API.
3. Figma may not expose all properties to every role, file, node, or UI mode.
4. The library can return an `INCOMPLETE_NODE_DATA` error when the UI does not expose readable node details.
5. Image/SVG export is disabled initially because it adds extra UI interactions. Enable it only after basic node extraction is validated.
6. The extractor does not guarantee complete variables, design-system metadata, prototype interactions, constraints, or responsive behaviour.
7. The local browser session is sensitive. Do not expose it through an API endpoint or commit it.

## Troubleshooting

- **Logs:** every failure is logged to stderr as `<time> [ERROR] [<where>] <message> (<inputs>)` followed by the stack trace. For example, `[mcp:get_design] … (id=frame-2)`, `[pipeline:extract] … (figmaUrl=…)` or `[api:readAsset] …`. Search for `[ERROR]` or `[WARN]`. For the MCP server these lines appear in your agent's MCP log/output panel. Set `LOG_STACK=0` for one line per error without the stack.

- `FIGMA_LOGIN_REQUIRED`: sign-in did not complete (window closed or 5-minute timeout). Retry, or call the `figma_login` MCP tool, or run `npm run login`.
- If login fails before a browser appears, check the `[figma-auth]` diagnostic line. On Windows, an Application Control policy may block Playwright's downloaded Chromium; ask your administrator to approve the browser instead of bypassing the policy.
- The login adapter detects completion when the browser reaches a `www.figma.com/files...` URL. If sign-in or SSO does not return there, the browser stays open until `FIGMA_LOGIN_TIMEOUT_MS` (default 5 minutes; `0` waits forever).
- `NOT_FOUND_OR_NO_ACCESS`: check the URL and confirm the same account can open the file.
- `INCOMPLETE_NODE_DATA`: open the same node in Figma and check whether the right-side Inspect/design properties are available. Try a smaller frame/node URL.
- Empty/missing styles: the property may not be exposed by the current Figma UI/library version.

## Suggested next milestone

Run this against one Exam Section frame and keep:
1. the source Figma URL,
2. the extracted JSON,
3. a screenshot of the same frame,
4. a short comparison table of correct/missing values.

Only after this passes should you add asset export, design-token aggregation, incremental refresh, and richer MCP tools.
