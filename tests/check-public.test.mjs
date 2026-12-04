import assert from "node:assert/strict";
import { test } from "node:test";
import { checkCommit, checkPath, checkText } from "../lib/check-public.js";

// The fixtures are assembled from pieces, so this file does not contain anything that looks like a real secret.
const rules = text => checkText(text).map(finding => finding.rule);

test("finds keys, tokens and credentials", () => {
  assert.deepEqual(rules(["-----BEGIN RSA", "PRIVATE KEY-----"].join(" ")), ["private key"]);
  assert.deepEqual(rules(`token ${["ghp", "a".repeat(36)].join("_")}`), ["token or key"]);
  assert.deepEqual(rules(`${["github", "pat", "b".repeat(40)].join("_")}`), ["token or key"]);
  assert.deepEqual(rules(`Authorization: Bearer ${"c".repeat(30)}`), ["credential in a connection string or header"]);
  assert.deepEqual(rules(`password: "${"d".repeat(12)}"`), ["value assigned to a secret-like name"]);
  assert.deepEqual(rules("secrets: inherit"), []);
  assert.deepEqual(rules("RELEASE_NOTES_APP_PRIVATE_KEY: ${{ secrets.RELEASE_NOTES_APP_PRIVATE_KEY }}"), []);
});

test("finds private e-mail addresses but allows noreply and example addresses", () => {
  assert.deepEqual(rules(["someone", "hotmail.com"].join("@")), ["e-mail address"]);
  assert.deepEqual(rules(["123+user", "users.noreply.github.com"].join("@")), []);
  assert.deepEqual(rules(["someone", "example.com"].join("@")), []);
  assert.deepEqual(rules("@nuxt/eslint and @swedbankpay/design-guide"), []);
});

test("finds internal hosts, addresses and local paths", () => {
  assert.deepEqual(rules("see https://wiki." + "corp.internal/page"), ["internal host or address"]);
  assert.deepEqual(rules("host 10.1." + "2.3"), ["internal host or address"]);
  assert.deepEqual(rules("https://team." + "atlassian.net/browse"), ["internal host or address"]);
  assert.deepEqual(rules("/Users/" + "someone/project"), ["local file path"]);
  assert.deepEqual(rules("pull.internal and inputs.internal-paths"), []);
  assert.deepEqual(rules("https://swedbankpay.github.io/release-notes/"), []);
});

test("warns about other repositories, and the ignore marker skips a line", () => {
  assert.deepEqual(checkText(["see SwedbankPay", "other-repo"].join("/"))[0].severity, "warning");
  assert.deepEqual(checkText("see SwedbankPay/release-notes"), []);
  assert.deepEqual(checkText(`password: "${"e".repeat(12)}" # check-public: ignore`), []);
});

test("finds files that must not be committed", () => {
  for (const path of [".env", "app/.env.local", "keys/app.pem", ".npmrc", "playwright/.auth/user.json"]) {
    assert.equal(checkPath(path).length, 1, path);
  }
  assert.deepEqual(checkPath("data/mp.json"), []);
  assert.deepEqual(checkPath("docs/environment.md"), []);
});

test("checks commit e-mail addresses and messages", () => {
  const commit = { hash: "abcdef1234", message: "Add release", authorEmail: "", committerEmail: "" };
  const ok = ["12345+user@users.noreply.github.com", "noreply@github.com", ["first.last", "swedbankpay.com"].join("@")];
  for (const email of ok) assert.deepEqual(checkCommit({ ...commit, authorEmail: email, committerEmail: email }), []);
  const bad = checkCommit({ ...commit, authorEmail: ["me", "hotmail.com"].join("@"), committerEmail: ok[0] });
  assert.equal(bad.length, 1);
  assert.match(bad[0].rule, /author e-mail/);
  assert.ok(!bad[0].sample.includes(["me", "hotmail.com"].join("@")));
  assert.equal(checkCommit({ ...commit, message: `Fix ${["ghp", "f".repeat(36)].join("_")}` }).length, 1);
});
