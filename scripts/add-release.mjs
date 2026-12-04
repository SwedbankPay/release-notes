import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FeedSyntaxError } from "../lib/read-feeds.js";
import { validateFeeds } from "../lib/validate-feed.js";

// Adds an empty release at the top of a product's feed, ready for entries:
//   npm run release -- <product-slug> <version> <date> [stage]      e.g.  npm run release -- mp 3.2.0 2026-12-02
// The release has "technical": true, which adds the generic "Technical improvements" entry. Remove it if the release
// had no changes that customers do not see. With "stage" the release is marked as only in stage.

const [slug, version, date, environment] = process.argv.slice(2);
const feedsDirectory = process.env.FEEDS_DIR || new URL("../data/", import.meta.url).pathname;

if (
  !/^[a-z0-9]+$/.test(slug ?? "") ||
  !/^\d+\.\d+\.\d+$/.test(version ?? "") ||
  !/^\d{4}-\d{2}-\d{2}$/.test(date ?? "") ||
  ![undefined, "stage"].includes(environment)
) {
  console.error("Usage: npm run release -- <product-slug> <version> <date> [stage]   e.g. mp 3.2.0 2026-12-02");
  process.exit(1);
}

const path = join(feedsDirectory, `${slug}.json`);
if (!existsSync(path)) {
  console.error(
    `There is no feed for "${slug}". Create data/${slug}.json with the product and an empty list of releases.`
  );
  process.exit(1);
}

const before = readFileSync(path, "utf8");
let current;
try {
  current = JSON.parse(before);
} catch (error) {
  console.error(new FeedSyntaxError(`data/${slug}.json`, before, error).message);
  process.exit(1);
}
if (current.releases.some(release => release.version === version)) {
  console.log(`${version} is already in data/${slug}.json.`);
  process.exit(0);
}

const stageLine = environment ? `\n      "environment": "${environment}",` : "";
const release = `    {\n      "version": "${version}",\n      "date": "${date}",${stageLine}\n      "technical": true,\n      "entries": []\n    }`;
const hasReleases = current.releases.length > 0;
const after = before.replace(
  /("releases":\s*\[)\r?\n/,
  (match, start) => `${start}\n${release}${hasReleases ? "," : ""}\n`
);
if (after === before) {
  console.error(`Could not find the list of releases in data/${slug}.json.`);
  process.exit(1);
}

const errors = validateFeeds([{ name: `${slug}.json`, feed: JSON.parse(after) }]);
if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}
writeFileSync(path, after);
console.log(`Added release ${version} to data/${slug}.json. Add the customer-visible entries to its "entries" list.`);
