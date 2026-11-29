import { useState } from "react";
import type { DesignNode } from "../types";

interface Props {
  node: DesignNode;
  selectedId: string | null;
  onSelect: (node: DesignNode) => void;
  depth?: number;
}

export function LayerTree({ node, selectedId, onSelect, depth = 0 }: Props) {
  const [open, setOpen] = useState(depth < 2);
  const hasChildren = node.children.length > 0;
  return (
    <div>
      <div
        className={`layer${node.id === selectedId ? " layer-selected" : ""}`}
        style={{ paddingLeft: 8 + depth * 14 }}
        onClick={() => onSelect(node)}
      >
        <span
          className="twisty"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(!open);
          }}
        >
          {hasChildren ? (open ? "▾" : "▸") : ""}
        </span>
        <span className="layer-type">{node.type.slice(0, 4)}</span>
        <span className="layer-name">{node.name}</span>
      </div>
      {open &&
        node.children.map((c, i) => (
          <LayerTree key={c.id ?? i} node={c} selectedId={selectedId} onSelect={onSelect} depth={depth + 1} />
        ))}
    </div>
  );
}
