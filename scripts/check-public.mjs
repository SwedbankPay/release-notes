import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { checkCommit, checkPath, checkText } from "../lib/check-public.js";

// Checks everything that would be published when this branch is pushed or the pull request is merged, so run it
// before every commit and push:
//   npm run check:public                       compares with origin/main
//   npm run check:public -- --base <ref>       compares with another commit, as the pull request check does
// It looks at the added lines of the diff (committed, staged, unstaged and new files), the file names, and the
// commits that are not in the base yet (author and committer e-mail addresses, and the messages). It fails on
// anything that looks like a secret, a private e-mail address, an internal address or a local path. Rules and the
// ignore marker are in lib/check-public.js.

const args = process.argv.slice(2);
const baseIndex = args.indexOf("--base");
const base = baseIndex === -1 ? "origin/main" : args[baseIndex + 1];
const SKIPPED = new Set(["package-lock.json"]);

const git = (...gitArgs) => execFileSync("git", gitArgs, { encoding: "utf8", maxBuffer: 100_000_000 });

try {
  git("rev-parse", "--verify", `${base}^{commit}`);
} catch {
  console.error(`Cannot find "${base}". Run "git fetch origin", or pass another commit with --base <ref>.`);
  process.exit(2);
}

// Compare with where this branch left the base, so commits that reached the base later are not counted.
const mergeBase = git("merge-base", base, "HEAD").trim();
const findings = [];

// Names of added or changed files, and the added lines per file.
const changed = git("diff", "--name-only", "--diff-filter=ACMR", mergeBase).split("\n").filter(Boolean);
const untracked = git("ls-files", "--others", "--exclude-standard").split("\n").filter(Boolean);
for (const path of [...changed, ...untracked]) findings.push(...checkPath(path));

const diff = git("diff", "-U0", "--no-color", "--diff-filter=ACMR", mergeBase);
let file = null;
let line = 0;
for (const row of diff.split("\n")) {
  if (row.startsWith("+++ ")) {
    file = row.startsWith("+++ b/") ? row.slice(6) : null;
  } else if (row.startsWith("@@")) {
    line = Number(/\+(\d+)/.exec(row)?.[1] ?? 0) - 1;
  } else if (row.startsWith("+") && file && !SKIPPED.has(file)) {
    line++;
    findings.push(...checkText(row.slice(1), `${file}:${line}`));
  } else if (!row.startsWith("-")) {
    line++;
  }
}

for (const path of untracked) {
  if (SKIPPED.has(path) || !existsSync(path)) continue;
  const content = readFileSync(path);
  if (content.includes(0)) continue;
  findings.push(...checkText(content.toString("utf8"), path));
}

const log = git("log", "--no-merges", "--format=%H%x1f%ae%x1f%ce%x1f%B%x1e", `${mergeBase}..HEAD`);
for (const entry of log.split("\x1e").filter(item => item.trim())) {
  const [hash, authorEmail, committerEmail, message] = entry.trim().split("\x1f");
  findings.push(...checkCommit({ hash, authorEmail, committerEmail, message }));
}

const errors = findings.filter(finding => finding.severity === "error");
const warnings = findings.filter(finding => finding.severity === "warning");
for (const { severity, where, rule, sample } of findings) {
  const prefix = severity === "error" ? "::error::" : "::warning::";
  console.log(
    `${process.env.GITHUB_ACTIONS ? prefix : `${severity.toUpperCase()}: `}${where}: ${rule}${sample ? ` (${sample})` : ""}`
  );
}
if (errors.length > 0) {
  console.error(
    `\n${errors.length} problem(s) found. This repository is public: remove the content, or, for a reviewed false positive, add "check-public: ignore" to the line.`
  );
  process.exit(1);
}
console.log(
  `Nothing sensitive found against ${base}${warnings.length ? `, ${warnings.length} warning(s) to read` : ""}. Still read the diff.`
);
