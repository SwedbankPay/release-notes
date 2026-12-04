import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addRelease,
  formatRelease,
  internalPathPatterns,
  isInternalPullRequest,
  pullRequestBody,
  pullRequestNumbers
} from "../lib/draft-release-notes.js";
import { validateFeeds } from "../lib/validate-feed.js";

const feed = `{
  "$schema": "../schema/release-notes.schema.json",
  "product": "Merchant Portal",
  "releases": [
    {
      "version": "3.1.9",
      "date": "2026-11-24",
      "entries": [
        {
          "category": "Terminals",
          "tags": ["IMPROVEMENT"],
          "title": "Filter terminals by store",
          "summary": "Narrow the terminal list down to one store."
        }
      ]
    }
  ]
}
`;

const release = {
  version: "3.1.10",
  date: "2026-12-01",
  technical: true,
  entries: [
    {
      category: "Stores",
      tags: ["NEW", "ACTION REQUIRED"],
      title: "Sort stores",
      summary: "You can now sort the stores on company pages.",
      details: "Choose a column heading to sort."
    }
  ]
};

test("finds each pull request in the release body once", () => {
  const body = [
    "* Fix a by @a in https://github.com/org/repo/pull/240",
    "* Fix b by @b in https://github.com/org/repo/pull/241",
    "**Full Changelog**: https://github.com/org/repo/pull/240"
  ].join("\n");
  assert.deepEqual(pullRequestNumbers(body), [240, 241]);
  assert.deepEqual(pullRequestNumbers(undefined), []);
});

test("classifies bots and pull requests that only touch internal paths as internal", () => {
  assert.equal(
    isInternalPullRequest({ authorLogin: "dependabot[bot]", authorType: "Bot", files: ["src/a.vue"] }),
    true
  );
  assert.equal(isInternalPullRequest({ files: ["tests/a.test.mjs", "docs/x.md", "package.json"] }), true);
  assert.equal(isInternalPullRequest({ files: ["tests/a.test.mjs", "src/b.vue"] }), false);
  assert.equal(isInternalPullRequest({ files: [] }), false);
});

test("repositories can add their own internal paths", () => {
  const patterns = internalPathPatterns("^internal/\n\n  ^tools/[^/]+/tests/  ");
  assert.equal(isInternalPullRequest({ files: ["internal/a.js", "tests/b.mjs"] }, patterns), true);
  assert.equal(isInternalPullRequest({ files: ["internal/a.js"] }), false);
  assert.equal(isInternalPullRequest({ files: ["app/pages/a.vue", "internal/a.js"] }, patterns), false);
});

test("adds the release at the top in the same formatting, valid for the feed, and only once", () => {
  const updated = addRelease(feed, release);
  const parsed = JSON.parse(updated);
  assert.deepEqual(
    parsed.releases.map(item => item.version),
    ["3.1.10", "3.1.9"]
  );
  assert.deepEqual(parsed.releases[0], release);
  assert.ok(updated.includes('          "tags": ["NEW", "ACTION REQUIRED"],'));
  assert.deepEqual(validateFeeds([{ name: "mp.json", feed: parsed }]), []);
  assert.equal(addRelease(updated, release), updated);
});

test("a release without entries is written with an empty list, and works in an empty feed", () => {
  const empty = '{\n  "product": "Merchant Portal",\n  "releases": [\n  ]\n}\n';
  const updated = addRelease(empty, { version: "3.2.0", date: "2026-12-02", technical: true, entries: [] });
  assert.deepEqual(JSON.parse(updated).releases, [
    { version: "3.2.0", date: "2026-12-02", technical: true, entries: [] }
  ]);
  assert.ok(formatRelease({ version: "3.2.0", date: "2026-12-02", technical: true }).includes('"entries": []'));
});

test("the pull request body contains no internal references", () => {
  const body = pullRequestBody({
    product: "Merchant Portal",
    version: "3.1.10",
    date: "2026-12-01",
    technical: true,
    aiAdded: 2
  });
  assert.match(body, /\[x\] Technical improvements/);
  assert.match(body, /2 AI-drafted entries/);
  assert.doesNotMatch(body, /https?:\/\/|\b[A-Z][A-Z0-9]+-\d+\b|@\w/);
});
