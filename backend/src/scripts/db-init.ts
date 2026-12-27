import { connectMongo, disconnectMongo } from "../db/mongo.js";
import { DesignAssetModel, DesignModel } from "../db/design.model.js";
import { logError } from "../logger.js";

// Usage: npm run db:init
// Creates the `figmaAgent` (designs) and `figmaAgentAssets` (PNG/SVG bytes) collections and their indexes.
// Safe to run repeatedly: existing data is kept, indexes are brought in line with the schema.
try {
  const mongoose = await connectMongo();
  await DesignModel.createCollection();
  await DesignAssetModel.createCollection();
  await DesignAssetModel.syncIndexes();
  const dropped = await DesignModel.syncIndexes();
  const indexes = await DesignModel.listIndexes();
  console.log(`[db:init] Database '${mongoose.connection.name}', collection '${DesignModel.collection.name}' ready.`);
  console.log(`[db:init] Indexes: ${indexes.map((i) => i.name).join(", ")}`);
  if (dropped.length) console.log(`[db:init] Dropped outdated indexes: ${dropped.join(", ")}`);
  console.log(`[db:init] Designs stored: ${await DesignModel.countDocuments()}, assets: ${await DesignAssetModel.countDocuments()}`);
} catch (error) {
  logError("db:init", error);
  process.exitCode = 1;
} finally {
  await disconnectMongo().catch((error) => logError("db:init:disconnect", error));
}
