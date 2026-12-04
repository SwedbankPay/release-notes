// Pure functions for the automatic draft of a release. scripts/draft-release-notes.mjs does the git and GitHub work.

// A pull request that only touches these paths cannot change what customers see. Repositories add their own through
// the `internal-paths` input of the draft workflow.
const DEFAULT_INTERNAL_PATHS = [
  /^tests?\//,
  /^docs\//,
  /^\.github\//,
  /^\.husky\//,
  /^\.vscode\//,
  /^scripts\//,
  /(^|\/)package(-lock)?\.json$/,
  /^(README|AGENTS|CONTRIBUTING)\.md$/,
  /^eslint\.config\.[cm]?js$/,
  /^\.prettier/
];

export function internalPathPatterns(extra = "") {
  const patterns = extra
    .split("\n")
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => new RegExp(line));
  return [...DEFAULT_INTERNAL_PATHS, ...patterns];
}

export function isInternalPullRequest(
  { authorLogin = "", authorType = "", files = [] },
  patterns = DEFAULT_INTERNAL_PATHS
) {
  if (authorType === "Bot" || authorLogin.endsWith("[bot]")) return true;
  return files.length > 0 && files.every(file => patterns.some(pattern => pattern.test(file)));
}

export function pullRequestNumbers(releaseBody = "") {
  return [...new Set([...releaseBody.matchAll(/\/pull\/(\d+)/g)].map(match => Number(match[1])))];
}

// Matches the formatting of the feeds in data/, so the pull request diff only shows the new release.
export function formatRelease({ version, date, technical, entries = [] }) {
  const formatEntry = entry => {
    const lines = [
      `"category": ${JSON.stringify(entry.category)}`,
      `"tags": [${entry.tags.map(tag => JSON.stringify(tag)).join(", ")}]`,
      `"title": ${JSON.stringify(entry.title)}`,
      `"summary": ${JSON.stringify(entry.summary)}`
    ];
    if (entry.details) lines.push(`"details": ${JSON.stringify(entry.details)}`);
    return `        {\n${lines.map(line => `          ${line}`).join(",\n")}\n        }`;
  };
  const lines = [`"version": ${JSON.stringify(version)}`, `"date": ${JSON.stringify(date)}`];
  if (technical) lines.push('"technical": true');
  lines.push(entries.length ? `"entries": [\n${entries.map(formatEntry).join(",\n")}\n      ]` : '"entries": []');
  return `    {\n${lines.map(line => `      ${line}`).join(",\n")}\n    }`;
}

/** Adds a release at the top of a feed's `releases`, unless the version is already there. */
export function addRelease(feedText, release) {
  const feed = JSON.parse(feedText);
  if (feed.releases.some(existing => existing.version === release.version)) return feedText;
  const updated = feedText.replace(
    /("releases":\s*\[)\r?\n/,
    (match, start) => `${start}\n${formatRelease(release)}${feed.releases.length ? "," : ""}\n`
  );
  if (updated === feedText) throw new Error("Could not find the list of releases in the feed.");
  JSON.parse(updated);
  return updated;
}

export function pullRequestBody({ product, version, date, technical, aiAdded = 0 }) {
  const customerLine =
    aiAdded > 0
      ? `- [ ] ${aiAdded} AI-drafted entries for customer-visible changes reviewed: check the wording, and remove or add entries`
      : "- [ ] Entries for customer-visible changes added, or confirmed that there are none";
  return [
    `Release notes for ${product} ${version}, released ${date}.`,
    "",
    "This draft was opened automatically when the release reached production.",
    "",
    `- [${technical ? "x" : " "}] Technical improvements (the generic entry for changes customers do not see)`,
    customerLine,
    "- [ ] Marked ready for review",
    "",
    "Write for customers: no Jira keys, links, pull request numbers or usernames. See CONTRIBUTING.md."
  ].join("\n");
}
