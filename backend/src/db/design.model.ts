import mongoose, { Schema } from "mongoose";

/** One exported PNG/SVG, tied to a design node by nodeId. Its bytes are in DesignAssetModel. */
const AssetSchema = new Schema(
  {
    nodeId: { type: String, required: true },
    name: { type: String, required: true },
    kind: { type: String, enum: ["png", "svg"], required: true },
    file: { type: String, required: true },
    width: { type: Number, default: null },
    height: { type: Number, default: null }
  },
  { _id: false }
);

/**
 * One extracted Figma design.
 * `nodes` is a deep, irregular layer tree, so it is stored as-is (Mixed).
 * designId / sourceKey / nodeCount / assetCount are bookkeeping fields added for
 * lookups and listing; they are stripped again when a design is read back.
 */
const DesignSchema = new Schema(
  {
    designId: { type: String, required: true, unique: true, trim: true },
    sourceKey: { type: String, index: true }, // "<fileKey>|<nodeId>" of source.url, for cache lookups
    schemaVersion: { type: String },
    extractedAt: { type: String },
    designName: { type: String, required: true },
    pageId: { type: String },
    source: { type: Schema.Types.Mixed },
    assets: { type: [AssetSchema], default: undefined },
    nodes: { type: Schema.Types.Mixed, default: [] },
    extractionNotes: { type: [Schema.Types.Mixed], default: [] },
    nodeCount: { type: Number, default: 0 },
    assetCount: { type: Number, default: 0 }
  },
  {
    collection: "figmaAgent",
    timestamps: true, // createdAt / updatedAt
    minimize: false, // keep empty objects such as `styles: {}` in the layer tree
    strict: false // keep any extra top-level fields a newer extractor adds
  }
);

DesignSchema.index({ updatedAt: -1 });

/** Fields that exist only in MongoDB, removed before a design is returned to callers. */
export const DB_ONLY_FIELDS = ["_id", "__v", "designId", "sourceKey", "nodeCount", "assetCount", "createdAt", "updatedAt"] as const;

export const DesignModel = mongoose.model("Design", DesignSchema);

/**
 * The bytes of one exported asset (SVG markup or PNG image), kept out of the design
 * document so reading a design stays small and no file is ever written to disk.
 * The MCP server hands these to the agent, which saves them in its own frontend project.
 */
const DesignAssetSchema = new Schema(
  {
    designId: { type: String, required: true },
    file: { type: String, required: true },
    kind: { type: String, enum: ["png", "svg"], required: true },
    data: { type: Buffer, required: true }
  },
  { collection: "figmaAgentAssets", timestamps: true }
);

DesignAssetSchema.index({ designId: 1, file: 1 }, { unique: true });

export const DesignAssetModel = mongoose.model("DesignAsset", DesignAssetSchema);
