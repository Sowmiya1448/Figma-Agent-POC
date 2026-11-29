import type { CSSProperties } from "react";
import type { DesignNode, FigmaColor, FigmaPaint } from "../types";

// Renders the extracted JSON as plain HTML boxes so you can eyeball how much
// of the Figma frame the extractor captured. This is a diagnostic preview,
// not the final generated UI (that is written by Copilot/Claude via MCP).

function unit(v: number) {
  return v > 1 ? v / 100 : v; // accept 0-1 or 0-100
}

export function toRgba(c: FigmaColor | null | undefined, extraOpacity = 1) {
  if (!c?.hex) return undefined;
  const hex = c.hex.replace("#", "");
  const full = hex.length === 3 ? hex.split("").map((h) => h + h).join("") : hex.slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return undefined;
  const a = unit(c.a ?? 1) * extraOpacity;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${+a.toFixed(3)})`;
}

const firstColor = (paints?: FigmaPaint[]) => toRgba(paints?.[0]?.color);

function autoLayout(flow?: string): "row" | "column" | null {
  const f = (flow ?? "").toLowerCase();
  if (f.includes("horiz") || f === "row") return "row";
  if (f.includes("vert") || f === "column") return "column";
  return null;
}

const isBackground = (child: DesignNode, parent: DesignNode) =>
  !!parent.size &&
  child.size?.width === parent.size.width &&
  child.size?.height === parent.size.height;

function nodeStyle(node: DesignNode, isRoot: boolean, parent?: DesignNode): CSSProperties {
  const s = node.styles ?? {};
  const style: CSSProperties = { boxSizing: "border-box" };
  const w = node.size?.width;
  const h = node.size?.height;
  if (w != null) style.width = w;
  if (h != null) style.height = h;

  const x = node.position?.x;
  const y = node.position?.y;
  if (isRoot) {
    style.position = "relative";
  } else if (x == null && parent && isBackground(node, parent)) {
    // Same size as its parent and no coordinates: a full-bleed background layer.
    style.position = "absolute";
    style.left = 0;
    style.top = 0;
  } else if (x != null && y != null) {
    style.position = "absolute";
    style.left = x;
    style.top = y;
  } else {
    style.position = "relative"; // no coordinates: let the parent's flex layout place it
    style.flexShrink = 0;
  }

  // Auto-layout container: only matters for children that lack coordinates.
  const dir = autoLayout(s.flow);
  if (dir && node.children.some((c) => c.position?.x == null)) {
    style.display = "flex";
    style.flexDirection = dir;
    style.gap = s.itemSpacing;
    style.paddingTop = s.paddingTop;
    style.paddingRight = s.paddingRight;
    style.paddingBottom = s.paddingBottom;
    style.paddingLeft = s.paddingLeft;
  } else if (!dir && node.children.length > 0 && node.children.every((c) => c.position?.x == null)) {
    // No auto layout and no coordinates (typical for view-only access): guess
    // the arrangement from sizes. Side by side if the children fit horizontally
    // but not vertically; otherwise a column spread over the parent's height.
    const flow = node.children.filter((c) => !isBackground(c, node));
    const sumW = flow.reduce((t, c) => t + (c.size?.width ?? 0), 0);
    const sumH = flow.reduce((t, c) => t + (c.size?.height ?? 0), 0);
    const row = w != null && h != null && sumW <= w && sumH > h;
    style.display = "flex";
    style.flexDirection = row ? "row" : "column";
    style.justifyContent = flow.length === 1 ? "center" : "space-between";
    style.alignItems = row || flow.length === 1 ? "center" : "flex-start";
  }

  const isText = node.type.toUpperCase() === "TEXT";
  if (isText) {
    style.color = firstColor(s.fills);
    const t = s.typography;
    if (t) {
      if (t.fontFamily) style.fontFamily = `"${t.fontFamily}", system-ui, sans-serif`;
      if (t.fontWeight) style.fontWeight = t.fontWeight;
      if (t.fontSize) style.fontSize = t.fontSize;
      if (t.lineHeightPx) style.lineHeight = `${t.lineHeightPx}px`;
      if (t.letterSpacing) style.letterSpacing = t.letterSpacing;
      if (t.textAlignHorizontal) {
        style.textAlign = t.textAlignHorizontal.toLowerCase() as CSSProperties["textAlign"];
      }
      if (t.textCase?.toUpperCase() === "UPPER") style.textTransform = "uppercase";
      if (t.textDecoration?.toUpperCase() === "UNDERLINE") style.textDecoration = "underline";
    }
    style.whiteSpace = "pre-wrap";
    style.overflowWrap = "break-word";
  } else if ((s.fills?.length ?? 0) > 1) {
    // Several paints on one node usually means a gradient in Figma's Inspect panel.
    const stops = s.fills!.map((p) => toRgba(p.color)).filter(Boolean);
    style.background = `linear-gradient(180deg, ${stops.reverse().join(", ")})`;
  } else {
    style.background = firstColor(s.fills);
  }

  const shadows: string[] = [];
  const stroke = firstColor(s.strokes);
  if (stroke && !isText) shadows.push(`inset 0 0 0 ${s.strokeWeight ?? 1}px ${stroke}`);
  for (const e of s.effects ?? []) {
    const type = e.type.toLowerCase();
    if (!type.includes("shadow")) continue;
    const c = toRgba(e.color) ?? "rgba(0,0,0,0.25)";
    const inset = type.includes("inner") ? "inset " : "";
    shadows.push(`${inset}${e.x ?? 0}px ${e.y ?? 0}px ${e.blur ?? 0}px ${e.spread ?? 0}px ${c}`);
  }
  if (shadows.length) style.boxShadow = shadows.join(", ");
  if (s.cornerRadius) style.borderRadius = s.cornerRadius;
  if (s.opacity != null) style.opacity = unit(s.opacity);
  if (!isRoot && !isText && node.type.toUpperCase() !== "GROUP") style.overflow = "hidden";
  return style;
}

// Figma's layers panel lists the top-most layer first. When there are no
// coordinates and no auto layout, stacking them in reverse is the closest guess
// to the visual top-to-bottom order.
function orderedChildren(node: DesignNode) {
  const noCoords = node.children.every((c) => c.position?.x == null);
  return noCoords && !autoLayout(node.styles?.flow) ? [...node.children].reverse() : node.children;
}

interface Props {
  node: DesignNode;
  selectedId: string | null;
  onSelect: (node: DesignNode) => void;
  isRoot?: boolean;
  parent?: DesignNode;
}

export function DesignPreview({ node, selectedId, onSelect, isRoot = false, parent }: Props) {
  if (node.visible === false) return null;
  const selected = node.id != null && node.id === selectedId;
  return (
    <div
      style={nodeStyle(node, isRoot, parent)}
      className={`fnode${selected ? " fnode-selected" : ""}`}
      title={`${node.name} (${node.type})`}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(node);
      }}
    >
      {node.characters}
      {orderedChildren(node).map((child, i) => (
        <DesignPreview key={child.id ?? i} node={child} parent={node} selectedId={selectedId} onSelect={onSelect} />
      ))}
    </div>
  );
}
