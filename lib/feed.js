// Turns a product feed (releases with entries) into the flat list of entries that the site shows. Used by the site and
// by the validation, and free of Node-only code so the browser build can import it.

export const TECHNICAL_CATEGORY = "Technical improvements";

/**
 * The generic entry that covers everything customers do not see in a release. The wording is fixed and never names
 * packages, versions, vulnerabilities or what a security update fixed.
 */
export function technicalEntry(product) {
  return {
    category: TECHNICAL_CATEGORY,
    tags: ["IMPROVEMENT"],
    title: "Technical improvements",
    summary: `Updates to underlying components and internal improvements that keep ${product} stable and secure. No action is needed.`
  };
}

export function slugify(text) {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/, "");
}

/**
 * Flattens a feed into entries with product, version, date, environment and a generated id
 * (`<slug>-<version>-<title>`), where the slug is the feed's file name without `.json`. A release without an
 * environment is in production. The generic technical entry is added to releases that ask for it.
 */
export function flattenFeed(feed, slug) {
  return feed.releases.flatMap(release => {
    const versionPart = release.version.replaceAll(".", "-");
    const environment = release.environment ?? "production";
    const entries = [...(release.entries ?? [])];
    if (release.technical) entries.push(technicalEntry(feed.product));
    const used = new Set();
    return entries.map(entry => {
      const base = `${slug}-${versionPart}-${slugify(entry.title) || "update"}`;
      let id = base;
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
      used.add(id);
      return { ...entry, id, product: feed.product, version: release.version, date: release.date, environment };
    });
  });
}
