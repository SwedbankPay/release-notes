import { FeedSyntaxError, readFeeds } from "../lib/read-feeds.js";
import { flattenFeed } from "../lib/feed.js";
import { validateFeeds } from "../lib/validate-feed.js";

let files;
try {
  files = readFeeds();
} catch (error) {
  console.error(error.message);
  // Shows the error on the line in the pull request's "Files changed".
  if (process.env.GITHUB_ACTIONS === "true" && error instanceof FeedSyntaxError) {
    const escape = text => text.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
    console.log(
      `::error file=${error.file},line=${error.line},col=${error.column},title=Invalid JSON::${escape(error.reason)}`
    );
  }
  process.exit(1);
}

if (files.length === 0) {
  console.error("No feeds found in data/.");
  process.exit(1);
}

const errors = validateFeeds(files);
if (errors.length > 0) {
  console.error(`The feeds in data/ are invalid:\n${errors.map(e => `  - ${e}`).join("\n")}`);
  process.exit(1);
}
const releases = files.reduce((sum, { feed }) => sum + feed.releases.length, 0);
const entries = files.reduce((sum, { name, feed }) => sum + flattenFeed(feed, name.replace(/\.json$/, "")).length, 0);
console.log(`${files.length} feed(s) in data/ are valid (${releases} releases, ${entries} entries).`);
