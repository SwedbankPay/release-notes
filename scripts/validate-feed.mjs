import { readFileSync } from "node:fs";
import { validateFeed } from "../lib/validate-feed.js";

const path = new URL("../data/release-notes.json", import.meta.url);
let feed;
try {
  feed = JSON.parse(readFileSync(path, "utf8"));
} catch (error) {
  console.error(`Could not read data/release-notes.json: ${error.message}`);
  process.exit(1);
}

const errors = validateFeed(feed);
if (errors.length > 0) {
  console.error(`data/release-notes.json is invalid:\n${errors.map(e => `  - ${e}`).join("\n")}`);
  process.exit(1);
}
console.log(`data/release-notes.json is valid (${feed.length} entries).`);
