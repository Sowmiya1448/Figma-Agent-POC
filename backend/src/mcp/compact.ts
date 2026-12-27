// What the agent receives is read token by token, so every byte costs time.
// The stored design keeps its full shape (REST API, MongoDB); the MCP tools send
// this compact view instead:
//   - no indentation (a deep layer tree is ~2x larger pretty-printed)
//   - null / empty values dropped: `position: {x: null, y: null}`, `children: []`,
//     `styles: {}`, `styleName: null` say nothing. The guide tells the agent that
//     a missing value means "not exposed", which is what null meant.
//   - `extractionNotes` dropped: the code-generation guide carries the same rules.

const DROP_TOP_LEVEL = new Set(["extractionNotes"]);

function prune(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(prune);
  if (!value || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(value)) {
    const v = prune(raw);
    if (v == null) continue;
    if (Array.isArray(v) && v.length === 0) continue;
    if (typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 0) continue;
    out[key] = v;
  }
  return out;
}

export function compactDesignJson(design: Record<string, unknown>) {
  const view: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(design)) if (!DROP_TOP_LEVEL.has(key)) view[key] = v;
  return JSON.stringify(prune(view));
}
