import assert from "node:assert/strict";
import { test } from "node:test";
import { flattenFeed, slugify, technicalEntry } from "../lib/feed.js";
import { validateFeed } from "../lib/validate-feed.js";

const feed = {
  product: "Merchant Portal",
  releases: [
    {
      version: "3.2.0",
      date: "2026-12-02",
      technical: true,
      entries: [
        {
          category: "Stores",
          tags: ["NEW"],
          title: "Sort stores and members",
          summary: "You can now sort the stores."
        },
        { category: "Reports", tags: ["FIX"], title: "Fixed batch totals", summary: "Batch totals are now correct." }
      ]
    },
    { version: "3.1.9", date: "2026-11-24", environment: "stage", technical: true }
  ]
};

test("flattens releases into entries with generated ids, and adds the technical entry on request", () => {
  const entries = flattenFeed(feed, "mp");
  assert.deepEqual(
    entries.map(entry => entry.id),
    [
      "mp-3-2-0-sort-stores-and-members",
      "mp-3-2-0-fixed-batch-totals",
      "mp-3-2-0-technical-improvements",
      "mp-3-1-9-technical-improvements"
    ]
  );
  assert.deepEqual(
    [entries[0].product, entries[0].version, entries[0].date, entries[0].environment],
    ["Merchant Portal", "3.2.0", "2026-12-02", "production"]
  );
  assert.equal(entries[3].environment, "stage");
  assert.equal(entries[2].summary, technicalEntry("Merchant Portal").summary);
  assert.match(entries[2].summary, /keep Merchant Portal stable and secure/);
});

test("ids stay unique when two titles slugify the same", () => {
  const twice = {
    product: "Merchant Portal",
    releases: [
      {
        version: "1.0.0",
        date: "2026-01-01",
        entries: [
          { category: "Stores", tags: ["NEW"], title: "Sort stores!", summary: "First summary here." },
          { category: "Stores", tags: ["NEW"], title: "Sort stores?", summary: "Second summary here." }
        ]
      }
    ]
  };
  assert.deepEqual(
    flattenFeed(twice, "mp").map(entry => entry.id),
    ["mp-1-0-0-sort-stores", "mp-1-0-0-sort-stores-2"]
  );
  assert.equal(slugify("  Ünïcode — title "), "unicode-title");
});

test("a valid feed passes, and the technical entry text is itself valid", () => {
  assert.deepEqual(validateFeed(feed), []);
});
