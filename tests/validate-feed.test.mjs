import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { validateFeed } from "../lib/validate-feed.js";

const entry = (overrides = {}) => ({
  id: "mp-3-2-0-example",
  date: "2026-12-01",
  product: "Merchant Portal",
  version: "3.2.0",
  category: "Transactions",
  tags: ["NEW"],
  title: "A customer friendly title",
  summary: "A short description of what changed for the customer.",
  ...overrides
});

test("the published feed is valid", () => {
  const feed = JSON.parse(readFileSync(new URL("../data/release-notes.json", import.meta.url), "utf8"));
  assert.deepEqual(validateFeed(feed), []);
});

test("a complete entry with details is valid", () => {
  assert.deepEqual(validateFeed([entry({ details: "Some more context about the change." })]), []);
});

test("rejects text that must not be published", () => {
  for (const summary of [
    "Implements BS-3242 for customers.",
    "See https://example.com for more information.",
    "Delivered by @someone in the team.",
    "Fixed in #232 for all customers."
  ]) {
    const errors = validateFeed([entry({ summary })]);
    assert.equal(errors.length > 0, true, summary);
    assert.match(errors[0], /must not be published/);
  }
});

test("rejects duplicate ids", () => {
  assert.deepEqual(validateFeed([entry(), entry()]), ['"mp-3-2-0-example": duplicate id']);
});

test("rejects unknown categories, tags and products, and malformed fields", () => {
  const invalid = [
    entry({ category: "Everything" }),
    entry({ tags: ["BETA"] }),
    entry({ tags: [] }),
    entry({ product: "Other" }),
    entry({ date: "01-12-2026" }),
    entry({ version: "v3" }),
    entry({ id: "Not Lowercase" }),
    entry({ extra: "field" })
  ];
  for (const item of invalid) assert.equal(validateFeed([item]).length > 0, true, JSON.stringify(item));
});

test("rejects a feed that is not an array", () => {
  assert.deepEqual(validateFeed({}), ["The feed must be a JSON array."]);
});
