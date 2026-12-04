import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { excerpt, findJsonError } from "./json-error.js";

const dataDirectory = new URL("../data/", import.meta.url);

/** A feed file that is not valid JSON. `file`, `line`, `column` and `reason` say where and why. */
export class FeedSyntaxError extends Error {
  constructor(file, text, cause) {
    const problem = findJsonError(text) ?? { line: 1, column: 1, reason: cause.message };
    super(
      `${file} is not valid JSON, line ${problem.line}, column ${problem.column}: ${problem.reason}.\n` +
        excerpt(text, problem),
      { cause }
    );
    this.name = "FeedSyntaxError";
    Object.assign(this, { file, ...problem });
  }
}

// Reads every product feed in data/. A file that is not valid JSON is reported with the line and the reason.
export function readFeeds(directory = dataDirectory) {
  const folder = directory instanceof URL ? directory.pathname : directory;
  return readdirSync(folder)
    .filter(name => name.endsWith(".json"))
    .sort()
    .map(name => {
      const text = readFileSync(join(folder, name), "utf8");
      try {
        return { name, feed: JSON.parse(text) };
      } catch (error) {
        throw new FeedSyntaxError(`data/${name}`, text, error);
      }
    });
}
