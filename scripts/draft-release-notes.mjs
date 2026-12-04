import { execFile, execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { assembleEntries, buildMessages, callCopilotCli, messagesToPrompt, parseEntries } from "../lib/draft-ai.js";
import {
  addRelease,
  formatRelease,
  internalPathPatterns,
  isInternalPullRequest,
  pullRequestBody,
  pullRequestNumbers
} from "../lib/draft-release-notes.js";
import { checkText } from "../lib/check-public.js";
import { validateFeeds } from "../lib/validate-feed.js";

// Opens a draft pull request in this repository when a product release reaches production. Run by
// .github/workflows/draft-release-notes.yml on a runner of the product repository, which is where the release is read.
// The new release always has "technical": true when it has internal changes, and with AI drafting on, the
// customer-visible entries are drafted with the GitHub Copilot CLI. A person always reviews the pull request, and
// nothing from the product's pull requests is copied: the AI rewrites it and the schema rejects leaks. If the AI draft
// fails, the run fails and no pull request is opened; the release can then be written by hand.
// The release-notes token (from the GitHub App) is only used for the final push and the pull request, never by the AI
// step. With DRY_RUN nothing is written: the draft is printed and added to the job summary.

const env = process.env;
const tag = env.TAG ?? "";
const product = env.PRODUCT;
const slug = env.PRODUCT_SLUG;
const sourceRepository = env.SOURCE_REPOSITORY;
const targetRepository = env.TARGET_REPOSITORY || "SwedbankPay/release-notes";
const reviewer = env.REVIEWER;
const dir = env.RELEASE_NOTES_DIR;
const aiEnabled = env.AI_ENABLED === "true";
const dryRun = env.DRY_RUN === "true";
const execFileAsync = promisify(execFile);

// Everything that is about to be published must pass the same check as `npm run check:public`, before anything is
// pushed: a branch and a pull request in a public repository are visible the moment they exist. Warnings count too.
const publicProblems = text =>
  checkText(text, "draft").map(({ rule, sample }) => (sample ? `${rule} (${sample})` : rule));

async function askModel(messages) {
  // The CLI auto-approves reads in its working directory, so it runs in an empty one, with a minimal environment: only
  // the Actions token, not the release-notes token.
  const workDir = mkdtempSync(join(tmpdir(), "copilot-"));
  const run = async (command, args) => {
    try {
      const copilotEnv = { PATH: env.PATH, HOME: env.HOME, GITHUB_TOKEN: env.GH_TOKEN };
      const options = { encoding: "utf8", maxBuffer: 10_000_000, env: copilotEnv, cwd: workDir };
      return (await execFileAsync(command, args, options)).stdout;
    } catch (error) {
      // The error text can contain the prompt, so only the exit code is reported.
      throw new Error(`The Copilot CLI failed (${error.code ?? "unknown"}).`, { cause: error });
    }
  };
  try {
    return await callCopilotCli({ prompt: messagesToPrompt(messages), run });
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

function run(command, args, options = {}) {
  return execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], ...options }).trim();
}

const gh = (args, token) => run("gh", args, { env: { ...env, GH_TOKEN: token } });
const git = (...args) => run("git", args, { cwd: dir });

// Pushes with the release-notes token passed through the environment, so it is never written to .git/config or put in
// command line arguments, which end up in error messages.
function gitPush(branch) {
  const header = `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${env.RELEASE_NOTES_TOKEN}`).toString("base64")}`;
  console.log(`::add-mask::${header.split(" ").pop()}`);
  run("git", ["push", "origin", branch], {
    cwd: dir,
    env: {
      ...env,
      GIT_CONFIG_COUNT: "1",
      GIT_CONFIG_KEY_0: "http.https://github.com/.extraheader",
      GIT_CONFIG_VALUE_0: header
    }
  });
}

if (!/^\d+\.\d+\.\d+$/.test(tag)) {
  console.log(`Skipping: "${tag}" is not a version tag.`);
  process.exit(0);
}
if (!product || !/^[a-z0-9]+$/.test(slug ?? "") || !sourceRepository) {
  console.error("PRODUCT, PRODUCT_SLUG (lowercase letters and digits) and SOURCE_REPOSITORY are required.");
  process.exit(1);
}

const feedPath = join(dir, "data", `${slug}.json`);
if (!existsSync(feedPath)) {
  console.error(`There is no feed for "${slug}": data/${slug}.json does not exist in ${targetRepository}.`);
  process.exit(1);
}
const before = readFileSync(feedPath, "utf8");
if (JSON.parse(before).releases.some(release => release.version === tag)) {
  console.log(`${tag} is already in data/${slug}.json, so there is nothing to draft.`);
  process.exit(0);
}

const sourceRelease = JSON.parse(gh(["api", `repos/${sourceRepository}/releases/tags/${tag}`], env.GH_TOKEN));
const date = sourceRelease.published_at.slice(0, 10);
const patterns = internalPathPatterns(env.INTERNAL_PATHS ?? "");

const pulls = pullRequestNumbers(sourceRelease.body).map(number => {
  const pull = JSON.parse(gh(["api", `repos/${sourceRepository}/pulls/${number}`], env.GH_TOKEN));
  const files = gh(
    ["api", "--paginate", `repos/${sourceRepository}/pulls/${number}/files`, "--jq", ".[].filename"],
    env.GH_TOKEN
  )
    .split("\n")
    .filter(Boolean);
  const internal = isInternalPullRequest(
    { authorLogin: pull.user?.login, authorType: pull.user?.type, files },
    patterns
  );
  return { title: pull.title, body: pull.body, files, internal };
});
const internalCount = pulls.filter(pull => pull.internal).length;
console.log(`${product} ${tag}: ${pulls.length} pull requests, ${internalCount} internal-only.`);

const branch = `${slug}/${tag}`;
const exists = git("ls-remote", "--heads", "origin", branch) !== "";

// Draft the customer-visible entries with AI, validated against the schema. People may already have edited an
// existing branch, so a re-run never drafts again.
async function draftWithAi() {
  const schema = JSON.parse(readFileSync(join(dir, "schema", "release-notes.schema.json"), "utf8"));
  const { category, tags } = schema.definitions.entry.properties;
  const named = ({ enum: names, enumDescriptions }) =>
    names.map((name, index) => ({ name, description: enumDescriptions?.[index] ?? "" }));
  const systemPrompt = readFileSync(join(dir, "prompts", "ai-system-prompt.md"), "utf8");
  const customerPulls = pulls.filter(pull => !pull.internal);
  if (customerPulls.length === 0) return [];

  let problems = [];
  for (let attempt = 1; attempt <= 2; attempt++) {
    const messages = buildMessages({
      systemPrompt,
      product,
      version: tag,
      categories: named(category),
      tags: named(tags.items),
      pulls: customerPulls,
      problems
    });
    try {
      const entries = assembleEntries(parseEntries(await askModel(messages)));
      const candidate = { version: tag, date, technical: true, entries };
      problems = validateFeeds([{ name: `${slug}.json`, feed: JSON.parse(addRelease(before, candidate)) }]);
      if (problems.length === 0) problems = publicProblems(formatRelease(candidate));
      if (problems.length === 0) return entries;
    } catch (error) {
      problems = [error.message];
    }
    console.warn(`AI draft attempt ${attempt} was rejected: ${problems.join(" | ")}`);
  }
  throw new Error("The AI draft was rejected twice.");
}

let entries = [];
if (aiEnabled && !exists) {
  try {
    entries = await draftWithAi();
  } catch (error) {
    console.error(`::error::No AI draft, so no pull request was opened. Write the release by hand. ${error.message}`);
    process.exit(1);
  }
} else if (!aiEnabled) {
  console.log("AI drafting is off, so customer-visible entries are not drafted.");
}

// "technical": true is the safe default: remove it from the pull request if the release had no internal changes.
const release = { version: tag, date, technical: internalCount > 0 || entries.length === 0, entries };
const after = addRelease(before, release);
const problems = validateFeeds([{ name: `${slug}.json`, feed: JSON.parse(after) }]);
if (problems.length > 0) {
  console.error(`::error::The draft is not valid: ${problems.join(" | ")}`);
  process.exit(1);
}

const title = `${product} ${tag} release notes`;
const body = pullRequestBody({ product, version: tag, date, technical: release.technical, aiAdded: entries.length });
const leaks = publicProblems([formatRelease(release), title, body, branch].join("\n"));
if (leaks.length > 0) {
  console.error(
    `::error::The draft contains something that must not be published, so nothing was pushed: ${leaks.join(" | ")}`
  );
  process.exit(1);
}

if (dryRun) {
  // Reading the target repository with the app token shows that the app is installed on it.
  const reachable = gh(["api", `repos/${targetRepository}`, "--jq", ".full_name"], env.RELEASE_NOTES_TOKEN);
  const text = `Dry run: nothing was pushed. The app token can read ${reachable}. This is the release that would be added to data/${slug}.json:\n\n\`\`\`json\n${formatRelease(release)}\n\`\`\`\n`;
  console.log(text);
  if (env.GITHUB_STEP_SUMMARY)
    appendFileSync(env.GITHUB_STEP_SUMMARY, `## Release notes draft for ${product} ${tag}\n\n${text}`);
  process.exit(0);
}

git("config", "user.name", env.GIT_AUTHOR_NAME || "release-notes[bot]");
git("config", "user.email", env.GIT_AUTHOR_EMAIL || "release-notes[bot]@users.noreply.github.com");
git("fetch", "origin");
git("checkout", "-B", branch, exists ? `origin/${branch}` : "origin/main");

// When the branch exists, people may have edited it, so keep what is there.
if (!exists) {
  writeFileSync(feedPath, after);
  git("add", `data/${slug}.json`);
  git("commit", "-m", `Add ${product} ${tag} release notes`);
  gitPush(branch);
}

const open = JSON.parse(
  gh(
    ["pr", "list", "--repo", targetRepository, "--head", branch, "--state", "open", "--json", "number"],
    env.RELEASE_NOTES_TOKEN
  )
);
if (open.length > 0) {
  console.log(`Pull request #${open[0].number} already exists for ${branch}.`);
  process.exit(0);
}

const url = gh(
  [
    "pr",
    "create",
    "--repo",
    targetRepository,
    "--draft",
    "--base",
    "main",
    "--head",
    branch,
    "--title",
    title,
    "--body",
    body
  ],
  env.RELEASE_NOTES_TOKEN
);
console.log(`Opened ${url}`);

if (reviewer) {
  try {
    gh(["pr", "edit", url, "--add-reviewer", reviewer], env.RELEASE_NOTES_TOKEN);
  } catch {
    console.warn("Could not request a reviewer; code owners will be asked when the pull request is ready.");
  }
}
