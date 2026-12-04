import { flattenFeed, TECHNICAL_CATEGORY } from "~~/lib/feed.js";

// One feed per product in data/*.json. They are validated at build time, then flattened and merged here.
const releaseNotes = Object.entries(import.meta.glob("~~/data/*.json", { eager: true, import: "default" })).flatMap(
  ([path, feed]) =>
    flattenFeed(
      feed,
      path
        .split("/")
        .pop()
        .replace(/\.json$/, "")
    )
);

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC"
});

export function formatReleaseDate(date) {
  return dateFormat.format(new Date(`${date}T00:00:00Z`));
}

function compareVersions(a, b) {
  const [pa, pb] = [a, b].map(version => version.split(".").map(Number));
  return pa.reduce((result, part, index) => result || part - pb[index], 0);
}

const technicalLast = note => (note.category === TECHNICAL_CATEGORY ? 1 : 0);

// Newest first, with the highest version first when releases share a date. Within a release, the umbrella entry for
// technical improvements comes last. The feed is validated at build time.
const sortedNotes = [...releaseNotes].sort(
  (a, b) =>
    b.date.localeCompare(a.date) ||
    compareVersions(b.version, a.version) ||
    technicalLast(a) - technicalLast(b) ||
    a.id.localeCompare(b.id)
);

export function useReleaseNotes() {
  const notes = sortedNotes;
  const categories = [...new Set(notes.map(note => note.category))].sort();
  const products = [...new Set(notes.map(note => note.product))].sort();
  const environments = [...new Set(notes.map(note => note.environment))].sort();

  // The page shows production by default; stage releases are for internal use and shown on request.
  function filter({ query = "", category = "all", product = "all", environment = "production" } = {}) {
    const needle = query.trim().toLocaleLowerCase();
    return notes.filter(note => {
      if (environment !== "all" && note.environment !== environment) return false;
      if (category !== "all" && note.category !== category) return false;
      if (product !== "all" && note.product !== product) return false;
      if (!needle) return true;
      return [note.title, note.summary, note.details, note.category, note.product, note.version, ...note.tags]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase()
        .includes(needle);
    });
  }

  // Groups already-sorted notes into releases (one product version per release).
  function groupByRelease(list) {
    const releases = new Map();
    for (const note of list) {
      const key = `${note.product}|${note.version}`;
      if (!releases.has(key)) {
        releases.set(key, {
          key,
          product: note.product,
          version: note.version,
          date: note.date,
          environment: note.environment,
          notes: []
        });
      }
      releases.get(key).notes.push(note);
    }
    return [...releases.values()];
  }

  return { notes, categories, products, environments, filter, groupByRelease };
}
