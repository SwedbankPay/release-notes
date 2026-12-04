import assert from "node:assert/strict";
import { test } from "node:test";
import {
  COPILOT_ARGS,
  assembleEntries,
  buildMessages,
  callCopilotCli,
  messagesToPrompt,
  parseEntries
} from "../lib/draft-ai.js";
import { validateFeeds } from "../lib/validate-feed.js";

const draft = {
  category: "Stores",
  tags: ["IMPROVEMENT"],
  title: " Sort stores and members ",
  summary: "You can now sort stores and members on company pages."
};

test("the prompt contains the allowed values and the pull request context, capped in size", () => {
  const messages = buildMessages({
    systemPrompt: "SYSTEM",
    product: "Merchant Portal",
    version: "3.2.0",
    categories: [{ name: "Stores", description: "Stores and setup." }, "Reports"],
    tags: [{ name: "NEW", description: "A new capability." }, "FIX"],
    pulls: [{ title: "BS-1 Sort", body: "x".repeat(5000), files: Array.from({ length: 100 }, (_, i) => `f${i}.vue`) }]
  });
  assert.equal(messages[0].content, "SYSTEM");
  assert.match(messages[1].content, /Allowed categories[^\n]*\n- Stores: Stores and setup\.\n- Reports\n/);
  assert.match(messages[1].content, /Allowed tags[^\n]*\n- NEW: A new capability\.\n- FIX\n/);
  const pulls = JSON.parse(messages[1].content.slice(messages[1].content.indexOf("[")));
  assert.equal(pulls[0].description.length, 800);
  assert.equal(pulls[0].changedFiles.length, 15);
});

test("a rejected answer is sent back with the problems", () => {
  const messages = buildMessages({
    systemPrompt: "S",
    product: "P",
    version: "1.0.0",
    categories: [],
    tags: [],
    pulls: [],
    problems: ["bad tag"]
  });
  assert.match(messages[1].content, /previous answer was rejected[\s\S]*- bad tag/);
});

test("parses plain and fenced JSON and rejects the rest", () => {
  const json = JSON.stringify({ entries: [draft] });
  assert.equal(parseEntries(json).length, 1);
  assert.equal(parseEntries("```json\n" + json + "\n```").length, 1);
  assert.deepEqual(parseEntries('{"entries": []}'), []);
  assert.throws(() => parseEntries("not json"), /not valid JSON/);
  assert.equal(parseEntries(`Here you go:\n${json}\nHope it helps.`).length, 1);
  assert.throws(() => parseEntries('{"items": []}'), /"entries" array/);
  assert.throws(() => parseEntries('{"entries": [{"title": "x"}]}'), /needs a "title" and a "summary"/);
});

test("assembled entries are trimmed, carry no ids and are valid inside a release", () => {
  const entries = assembleEntries([draft, { ...draft, title: "Another title", details: " More. This is more. " }]);
  assert.equal(entries[0].title, "Sort stores and members");
  assert.equal(entries[1].details, "More. This is more.");
  assert.ok(entries.every(entry => !("id" in entry) && !("slug" in entry)));
  const feed = { product: "Merchant Portal", releases: [{ version: "3.2.0", date: "2026-12-01", entries }] };
  assert.deepEqual(validateFeeds([{ name: "mp.json", feed }]), []);
});

test("the schema rejects an AI answer that leaks internal references", () => {
  const entries = assembleEntries([{ ...draft, summary: "Implements BS-3282 for https://example.com users." }]);
  const feed = { product: "Merchant Portal", releases: [{ version: "3.2.0", date: "2026-12-01", entries }] };
  assert.notDeepEqual(validateFeeds([{ name: "mp.json", feed }]), []);
});

test("the Copilot CLI gets one prompt and every tool kind denied, and its output is returned", async () => {
  const prompt = messagesToPrompt([
    { role: "system", content: "SYSTEM" },
    { role: "user", content: "TASK" }
  ]);
  assert.equal(prompt, "SYSTEM\n\n---\n\nTASK");
  let call;
  const output = await callCopilotCli({
    prompt,
    run: async (command, args) => {
      call = { command, args };
      return '{"entries": []}';
    }
  });
  assert.equal(output, '{"entries": []}');
  assert.deepEqual(call, { command: "copilot", args: ["-p", prompt, ...COPILOT_ARGS] });
  for (const kind of ["shell", "write", "read", "url", "memory"]) {
    assert.ok(call.args.includes(`--deny-tool=${kind}`), kind);
  }
  assert.ok(call.args.includes("--disallow-temp-dir"));
  assert.ok(!call.args.some(arg => arg.startsWith("--allow")));
  await assert.rejects(callCopilotCli({ prompt, run: async () => "  " }), /returned no content/);
});

test("a prompt too large for a command line argument is rejected", () => {
  assert.throws(() => messagesToPrompt([{ role: "user", content: "x".repeat(100_001) }]), /too large/);
});
