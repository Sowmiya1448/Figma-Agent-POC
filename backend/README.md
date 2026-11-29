# Figma Agent POC (View-access browser extraction)

A starter project to test whether a signed-in, view-only Figma account can expose useful design information through Figma's own UI. It uses `@figtools/core` (Playwright browser automation), saves normalized JSON locally, exposes an HTTP API, and provides an MCP server for Copilot/Claude-style clients.

> **Important:** This does not bypass Figma permissions, authentication, organisation policy, or usage restrictions. It only attempts to read information that Figma renders to the signed-in account. The extraction library is third-party and may break when Figma changes its UI. Test with a file you are authorised to access.

## Requirements

- Node.js 20+
- A Figma account with permission to open the target file
- Internet access for npm installation and Figma sign-in

## Setup (Windows PowerShell)

```powershell
cd figma-agent-poc
npm install
npx playwright install chromium
```

## Step 1 — Sign in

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

The saved JSON is written to `storage/designs/exam-section-dashboard.json`.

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
- `list_designs` — list local design snapshots
- `get_design` — retrieve a design snapshot by ID

MCP reads local JSON. It does not call Figma for every prompt.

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

- `FIGMA_LOGIN_REQUIRED`: run `npm run login` and complete sign-in.
- If login fails before a browser appears, check the `[figma-auth]` diagnostic line. On Windows, an Application Control policy may block Playwright's downloaded Chromium; ask your administrator to approve the browser instead of bypassing the policy.
- The login adapter detects completion when the browser reaches a `www.figma.com/files...` URL. If sign-in or SSO does not return there, the browser remains open and the login command keeps waiting.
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
