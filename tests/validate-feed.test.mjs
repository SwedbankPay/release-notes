import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { findJsonError } from "../lib/json-error.js";
import { readFeeds } from "../lib/read-feeds.js";
import { validateFeed, validateFeeds } from "../lib/validate-feed.js";

const schema = JSON.parse(readFileSync(new URL("../schema/release-notes.schema.json", import.meta.url), "utf8"));
const entryProperties = schema.definitions.entry.properties;

test("every category, tag and environment has a description for the editor, and CONTRIBUTING.md lists it", () => {
  const contributing = readFileSync(new URL("../CONTRIBUTING.md", import.meta.url), "utf8");
  const environment = schema.definitions.release.properties.environment;
  for (const field of [entryProperties.category, entryProperties.tags.items, environment]) {
    assert.equal(field.enumDescriptions.length, field.enum.length);
    for (const value of field.enum)
      assert.ok(contributing.includes(`\`${value}\``), `${value} is not in CONTRIBUTING.md`);
  }
});

const entry = (overrides = {}) => ({
  category: "Transactions",
  tags: ["NEW"],
  title: "A customer friendly title",
  summary: "A short description of what changed for the customer.",
  ...overrides
});
const feedOf = (...entries) => ({
  product: "Merchant Portal",
  releases: [{ version: "3.2.0", date: "2026-12-01", entries }]
});

test("the published feeds are valid", () => {
  assert.deepEqual(validateFeeds(readFeeds()), []);
});

test("a complete entry with details is valid", () => {
  assert.deepEqual(validateFeed(feedOf(entry({ details: "Some more context about the change." }))), []);
});

test("rejects text that must not be published", () => {
  for (const summary of [
    "Implements BS-3242 for customers.",
    "Implements bs-3242 for customers.",
    "Implements BS\u20113242 for customers.",
    "Implements ＢＳ－３２４２ for customers.",
    "See https://example.com for more information.",
    "Read more at mp-internal.swedbank.net today.",
    "Delivered by @someone in the team.",
    "Delivered by (@someone) in the team.",
    "Contact someone@example.com for help.",
    "Fixed in #232 for all customers.",
    "Fix totals (#1234) for customers.",
    "Merged in PR 1234 for customers.",
    "Token QWxhZGRpbjpvcGVuIHNlc2FtZVRva2Vu1234 in the text."
  ]) {
    const errors = validateFeed(feedOf(entry({ summary })));
    assert.equal(errors.length > 0, true, summary);
    assert.match(errors[0], /must not be published/);
  }
});

test("accepts ordinary customer text", () => {
  for (const summary of [
    "Search now also covers Apple Pay and Google Pay transactions from the last 90 days.",
    "You can sort stores and members on company and group pages.",
    "A new tab shows terminals for Estonia, Latvia and Lithuania."
  ]) {
    assert.deepEqual(validateFeed(feedOf(entry({ summary }))), [], summary);
  }
});

test("explains where an error is", () => {
  const errors = validateFeed(feedOf(entry(), entry({ category: "Everything" })));
  assert.equal(errors.length > 0, true);
  assert.match(errors[0], /^release #1, entry #2, category:/);
});

test("rejects bad releases", () => {
  const release = overrides => ({
    product: "Merchant Portal",
    releases: [{ version: "3.2.0", date: "2026-12-01", technical: true, ...overrides }]
  });
  assert.deepEqual(validateFeed(release({})), []);
  assert.deepEqual(validateFeed(release({ environment: "stage" })), []);
  assert.match(validateFeed(release({ environment: "test" }))[0], /environment: must be equal to one of the allowed/);
  assert.match(validateFeed(release({ technical: false }))[0], /add at least one entry, or set "technical": true/);
  assert.match(validateFeed(release({ version: "v3" }))[0], /version: must match pattern/);
  assert.match(validateFeed(release({ date: "01-12-2026" }))[0], /date: must match format "date"/);
  assert.match(validateFeed(release({ extra: 1 }))[0], /must NOT have additional properties/);
  assert.match(
    validateFeed({ product: "Merchant Portal", releases: [release({}).releases[0], release({}).releases[0]] })[0],
    /appears more than once/
  );
  assert.match(validateFeed(feedOf(entry(), entry()))[0], /is used twice/);
});

test("rejects unknown products, categories, tags and malformed entries", () => {
  const invalid = [
    { ...feedOf(entry()), product: "Other" },
    feedOf(entry({ category: "Technical improvements" })),
    feedOf(entry({ tags: ["BETA"] })),
    feedOf(entry({ tags: [] })),
    feedOf(entry({ title: "x" })),
    feedOf({ ...entry(), extra: "field" })
  ];
  for (const feed of invalid) assert.equal(validateFeed(feed).length > 0, true, JSON.stringify(feed));
});

test("rejects a feed that is not an object, and two files for one product", () => {
  assert.deepEqual(validateFeed([]), ["The feed must be a JSON object with a product and a list of releases."]);
  const a = { name: "mp.json", feed: feedOf(entry()) };
  assert.deepEqual(validateFeeds([a]), []);
  assert.deepEqual(validateFeeds([a, { name: "mp2.json", feed: feedOf(entry()) }]), [
    'mp2.json: "Merchant Portal" already has a feed in mp.json'
  ]);
});

test("finds where a JSON syntax error is, and says how to fix it", () => {
  const cases = [
    ['{\n  "a": 1\n  "b": 2\n}', 2, 9, /comma is missing after this property/],
    ['[\n  { "a": 1 }\n  { "a": 2 }\n]', 2, 13, /comma is missing after this item/],
    ['{\n  "a": [\n    1,\n  ]\n}', 3, 6, /remove the comma after the last item/],
    ['{\n  "a": 1,\n}', 2, 9, /remove the comma after the last property/],
    ['{\n  "a": [\n    {"b": 1}\n}', 4, 1, /list that starts on line 2 is not closed with \]/],
    ['{\n  "a": [\n    {"b": 1}\n  ]\n', 5, 1, /object that starts on line 1 is not closed with \}/],
    ['{\n  "a": "hei\n}', 2, 8, /missing its closing quotation mark/],
    ['{\n  "a": \u201cx\u201d\n}', 2, 8, /straight double quotes/],
    ['{\n  "a": 1\n}}', 3, 2, /one \} or \] too many/]
  ];
  for (const [text, line, column, reason] of cases) {
    assert.throws(() => JSON.parse(text));
    const problem = findJsonError(text);
    assert.deepEqual([problem.line, problem.column], [line, column], text);
    assert.match(problem.reason, reason);
  }
  assert.equal(findJsonError('{"a": [1, -2.5e3, "x\\n\\u00e6", true, false, null, {}]}'), null);
});

test("reading a feed with broken JSON names the file, the line and the reason", () => {
  const folder = mkdtempSync(join(tmpdir(), "feeds-"));
  try {
    writeFileSync(join(folder, "mp.json"), '{\n  "product": "Merchant Portal",\n  "releases": [],\n}\n');
    assert.throws(() => readFeeds(folder), {
      name: "FeedSyntaxError",
      file: "data/mp.json",
      line: 3,
      column: 17,
      message: /^data\/mp\.json is not valid JSON, line 3, column 17: remove the comma after the last property\.\n/
    });
  } finally {
    rmSync(folder, { recursive: true });
  }
});
