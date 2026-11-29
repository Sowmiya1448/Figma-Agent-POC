import { extractAndSave } from "./services/pipeline.js";

// Usage: npm run extract -- "<figma url>" [--id my-design] [--no-assets]
const args = process.argv.slice(2);
const url = args.find((a) => !a.startsWith("--"));
if (!url) {
  console.error('Usage: npm run extract -- "https://www.figma.com/design/..." [--id <designId>] [--no-assets]');
  process.exit(1);
}
const idIndex = args.indexOf("--id");

try {
  await extractAndSave(url, {
    designId: idIndex >= 0 ? args[idIndex + 1] : undefined,
    assets: args.includes("--no-assets") ? false : undefined,
    refresh: true
  });
} catch (error) {
  console.error(error);
  process.exit(1);
}
