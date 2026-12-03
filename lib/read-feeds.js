import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dataDirectory = new URL("../data/", import.meta.url);

// Reads every product feed in data/. A file that is not valid JSON is reported by name.
export function readFeeds(directory = dataDirectory) {
  const folder = directory instanceof URL ? directory.pathname : directory;
  return readdirSync(folder)
    .filter(name => name.endsWith(".json"))
    .sort()
    .map(name => {
      try {
        return { name, feed: JSON.parse(readFileSync(join(folder, name), "utf8")) };
      } catch (error) {
        throw new Error(`Could not read data/${name}: ${error.message}`, { cause: error });
      }
    });
}
