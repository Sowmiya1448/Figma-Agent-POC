import type { DesignNode } from "../types";
import { toRgba } from "./DesignPreview";

// Shows what was measured for a node and flags what is missing, so you can
// compare against the Figma properties panel (backend README, Step 6).
type Check = [label: string, get: (n: DesignNode) => unknown, textOnly?: boolean];

const padding = (n: DesignNode) => {
  const s = n.styles;
  const vals = [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft];
  return vals.some((v) => v != null) ? vals.map((v) => v ?? "–").join(" / ") : undefined;
};

const CHECKS: Check[] = [
  ["Width", (n) => n.size?.width],
  ["Height", (n) => n.size?.height],
  ["X", (n) => n.position?.x],
  ["Y", (n) => n.position?.y],
  ["Fill", (n) => n.styles.fills?.[0]?.color?.hex],
  ["Stroke", (n) => n.styles.strokes?.[0]?.color?.hex],
  ["Corner radius", (n) => n.styles.cornerRadius],
  ["Auto layout", (n) => n.styles.flow],
  ["Padding", padding],
  ["Item spacing", (n) => n.styles.itemSpacing],
  ["Font", (n) => n.styles.typography?.fontFamily, true],
  ["Font weight", (n) => n.styles.typography?.fontWeight, true],
  ["Font size", (n) => n.styles.typography?.fontSize, true],
  ["Line height", (n) => n.styles.typography?.lineHeightPx, true]
];

export function Properties({ node }: { node: DesignNode }) {
  const isText = node.type.toUpperCase() === "TEXT";
  const rows = CHECKS.filter(([, , textOnly]) => isText || !textOnly);
  const { children, ...rest } = node;
  return (
    <div className="props">
      <h3>{node.name}</h3>
      <div className="muted">
        {node.type} · {node.id} · {children.length} children
      </div>
      <table>
        <tbody>
          {rows.map(([label, get]) => {
            const v = get(node);
            const color =
              typeof v === "string" && /^#?[0-9a-f]{6}/i.test(v) ? toRgba({ hex: v, a: 1 }) : undefined;
            return (
              <tr key={label}>
                <td>{label}</td>
                <td className={v == null ? "missing" : ""}>
                  {color && <span className="swatch" style={{ background: color }} />}
                  {v == null ? "missing" : String(v)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {node.characters && <p className="chars">“{node.characters}”</p>}
      <details>
        <summary>Raw JSON (without children)</summary>
        <pre>{JSON.stringify(rest, null, 2)}</pre>
      </details>
    </div>
  );
}
