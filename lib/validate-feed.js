import Ajv from "ajv";
import addFormats from "ajv-formats";
import { readFileSync } from "node:fs";

const schema = JSON.parse(readFileSync(new URL("../schema/release-notes.schema.json", import.meta.url), "utf8"));

const ajv = new Ajv({ allErrors: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);

/**
 * Validates a release-notes feed. Returns a list of readable errors; an empty list means the feed is valid.
 * Besides the JSON Schema it enforces unique ids, which a schema cannot express.
 */
export function validateFeed(feed) {
  if (!Array.isArray(feed)) return ["The feed must be a JSON array."];

  const errors = [];
  if (!validateSchema(feed)) {
    for (const error of validateSchema.errors) {
      const entry = feed[Number(error.instancePath.split("/")[1])];
      const label = entry?.id ? `"${entry.id}"` : `entry ${error.instancePath.split("/")[1]}`;
      const path = error.instancePath.split("/").slice(2).join(".") || "(entry)";
      const message =
        error.keyword === "not"
          ? "contains text that must not be published (Jira key, link, PR number or username)"
          : error.message;
      errors.push(`${label} ${path}: ${message}`);
    }
  }

  const seen = new Set();
  for (const entry of feed) {
    if (typeof entry?.id !== "string") continue;
    if (seen.has(entry.id)) errors.push(`"${entry.id}": duplicate id`);
    seen.add(entry.id);
  }

  return errors;
}
