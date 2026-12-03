import Ajv from "ajv";
import addFormats from "ajv-formats";
import { readFileSync } from "node:fs";

const schema = JSON.parse(readFileSync(new URL("../schema/release-notes.schema.json", import.meta.url), "utf8"));

const ajv = new Ajv({ allErrors: true });
addFormats(ajv);
// Not validation: a description per allowed value, shown by editors such as VS Code and github.dev.
ajv.addKeyword("enumDescriptions");
const validateSchema = ajv.compile(schema);

function describe(error) {
  const parts = error.instancePath.split("/").slice(1);
  // /releases/2/entries/0/summary -> release 3, entry 1, summary
  const labels = [];
  for (let i = 0; i < parts.length; i++) {
    if (parts[i] === "releases") labels.push(`release #${Number(parts[++i]) + 1}`);
    else if (parts[i] === "entries") labels.push(`entry #${Number(parts[++i]) + 1}`);
    else labels.push(parts[i]);
  }
  const where = labels.join(", ") || "(file)";
  const message =
    error.keyword === "not"
      ? "contains text that must not be published (Jira key, link, host name, PR number, username, e-mail or token)"
      : error.message;
  return `${where}: ${message}`;
}

/**
 * Validates one product feed (`{ product, releases }`). Returns a list of readable errors; an empty list means the
 * feed is valid. Text is normalised (NFKC) before the schema runs, so look-alike characters such as full-width letters
 * cannot slip past the leak filter. Beyond the schema it checks what a schema cannot express: every release has
 * something to show, versions are unique, and titles are unique within a release.
 */
export function validateFeed(feed) {
  if (feed === null || typeof feed !== "object" || Array.isArray(feed)) {
    return ["The feed must be a JSON object with a product and a list of releases."];
  }

  const errors = [];
  const normalised = JSON.parse(JSON.stringify(feed), (key, value) =>
    typeof value === "string" ? value.normalize("NFKC") : value
  );
  if (!validateSchema(normalised)) errors.push(...validateSchema.errors.map(describe));

  const versions = new Set();
  for (const [index, release] of (Array.isArray(feed.releases) ? feed.releases : []).entries()) {
    const label = `release ${release?.version ?? `#${index + 1}`}`;
    if (typeof release?.version === "string") {
      if (versions.has(release.version)) errors.push(`${label}: the version appears more than once`);
      versions.add(release.version);
    }
    const entries = Array.isArray(release?.entries) ? release.entries : [];
    if (entries.length === 0 && !release?.technical) {
      errors.push(`${label}: add at least one entry, or set "technical": true`);
    }
    const titles = new Set();
    for (const entry of entries) {
      const title = typeof entry?.title === "string" ? entry.title.trim().toLowerCase() : null;
      if (title && titles.has(title)) errors.push(`${label}: the title "${entry.title}" is used twice`);
      if (title) titles.add(title);
    }
  }
  return errors;
}

/**
 * Validates all product feeds together: each file on its own, plus that every file has its own product. Files are
 * `{ name, feed }`, for example `{ name: "mp.json", feed }`.
 */
export function validateFeeds(files) {
  const errors = [];
  const owner = new Map();
  for (const { name, feed } of files) {
    for (const message of validateFeed(feed)) errors.push(`${name}: ${message}`);
    if (typeof feed?.product !== "string") continue;
    if (owner.has(feed.product))
      errors.push(`${name}: "${feed.product}" already has a feed in ${owner.get(feed.product)}`);
    owner.set(feed.product, name);
  }
  return errors;
}
