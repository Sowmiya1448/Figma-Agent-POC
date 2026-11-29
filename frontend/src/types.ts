// Mirrors backend normalizeDesign() output (src/services/figma.ts).
export interface FigmaColor { hex: string; a: number }
export interface FigmaPaint { styleName: string | null; color: FigmaColor }
export interface FigmaEffect {
  type: string; x: number | null; y: number | null;
  blur: number | null; spread: number | null; color: FigmaColor | null;
}
export interface Typography {
  styleName: string | null; fontFamily: string | null; fontWeight: number | null;
  fontSize: number | null; lineHeightPx: number | null; textAlignHorizontal?: string;
  letterSpacing?: number; textCase?: string; textDecoration?: string;
}
export interface NodeStyles {
  flow?: string; fills?: FigmaPaint[]; strokes?: FigmaPaint[]; strokeWeight?: number;
  cornerRadius?: number; effects?: FigmaEffect[]; opacity?: number;
  paddingTop?: number; paddingRight?: number; paddingBottom?: number; paddingLeft?: number;
  itemSpacing?: number; typography?: Typography; [key: string]: unknown;
}
export interface DesignNode {
  id: string | null; name: string; type: string; visible: boolean | null;
  position: { x: number | null; y: number | null } | null;
  size: { width: number | null; height: number | null } | null;
  characters: string | null; styles: NodeStyles; children: DesignNode[];
  /** Exported from Figma: image layers → png, icon groups → svg. GET /api/designs/<id>/assets/<file> */
  asset?: { kind: "png" | "svg"; file: string };
}
export interface DesignAsset {
  nodeId: string; name: string; kind: "png" | "svg"; file: string; width: number | null; height: number | null;
}
export interface Design {
  schemaVersion: string; extractedAt: string;
  source: { url: string; method: string; library: string };
  designName: string; pageId: string | null; nodes: DesignNode[]; extractionNotes: string[];
  assets?: DesignAsset[];
}
export interface DesignSummary {
  id: string; designName: string; extractedAt: string | null; sourceUrl: string | null; nodeCount: number; assetCount?: number;
}
