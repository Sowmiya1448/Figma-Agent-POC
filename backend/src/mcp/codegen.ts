// Instructions returned alongside the design JSON, so the AI client (Copilot / Claude)
// turns it into a React screen that follows this project's conventions.

const GUIDE = `CODE GENERATION GUIDE
Target: React + TypeScript function component (.tsx), default export, styles in a co-located
SCSS module (<ScreenName>.module.scss). Use semantic elements (<form>, <label>, <input>, <button>).

How to read the design JSON:
- Every node has size (px), styles (fills, strokes, cornerRadius, effects, opacity, padding, itemSpacing, flow) and children.
- styles.flow "Horizontal"/"Vertical" = Figma auto layout -> use flexbox (row/column) with gap = itemSpacing and the given padding.
- widthSizing/heightSizing: "Fixed" = exact px, "Hug" = fit content, "Fill" = stretch (flex: 1 / width: 100%).
- position.x/y may be null (view-only access does not expose them). Then infer placement from auto layout,
  sizes and sibling order; do NOT invent absolute coordinates unless the layout clearly requires it.
- TEXT nodes: content is "characters", colour is fills[0], typography gives fontFamily/fontWeight/fontSize/lineHeightPx.
- Several fills on one frame usually means a gradient or layered background - reproduce it with a CSS gradient.
- "Drop shadow" effects -> box-shadow; missing x/y/blur -> use a subtle default and add a TODO comment.
- Nodes with "asset": { kind, file } were exported from Figma (images → PNG, icon groups → SVG). Call
  get_design_assets with copyTo = "<screen folder>/assets", then import and render those files at the node's
  size instead of redrawing them (don't recreate the node's vector children). Only image/icon nodes WITHOUT an
  asset need a placeholder of the exact size plus a TODO.
- Use exact hex colours, px sizes, radii and fonts from the JSON. Never treat a missing value as 0.
- Generic layer names ("Frame 133656", "Group 2675") are not meaningful: name components/classes by their role.
- Reuse repeated structures (e.g. two identical input groups) as one component/class.

Write the screen to frontend/src/screens/<ScreenName>/ so it appears in the demo UI:
  <ScreenName>.tsx          default-exported React component, plus
                            export const figmaUrl = "<the Figma URL>";
  <ScreenName>.module.scss  its styles
  assets/                   exported PNG/SVG files (get_design_assets copyTo)
`;

export function codegenGuide() {
  return GUIDE;
}
