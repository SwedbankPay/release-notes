// AI-drafting of customer-visible entries with the GitHub Copilot CLI. Nothing here runs unless the workflow turns AI on.

const MAX_PULL_REQUESTS = 40;
const MAX_BODY_LENGTH = 800;
const MAX_FILES = 15;
const MAX_ENTRIES = 12;
// The Copilot CLI takes the prompt as one command line argument, which Linux limits to about 128 KB.
const MAX_PROMPT_LENGTH = 100_000;

export function pullRequestContext(pull) {
  return {
    title: pull.title,
    description: (pull.body ?? "").slice(0, MAX_BODY_LENGTH),
    changedFiles: pull.files.slice(0, MAX_FILES)
  };
}

// A value is either a name or { name, description }, so the model also sees what each category and tag is for.
function describeValue(value) {
  return typeof value === "string" ? `- ${value}` : `- ${value.name}: ${value.description}`;
}

export function buildMessages({ systemPrompt, product, version, categories, tags, pulls, problems = [] }) {
  const task = [
    `Product: ${product}`,
    `Released version: ${version}`,
    "Allowed categories (use exactly these names):",
    ...categories.map(describeValue),
    "Allowed tags (use exactly these names):",
    ...tags.map(describeValue),
    "",
    "Pull requests in this release (internal wording, for your understanding only; never copy it):",
    JSON.stringify(pulls.slice(0, MAX_PULL_REQUESTS).map(pullRequestContext), null, 2)
  ];
  if (problems.length > 0) {
    task.push(
      "",
      "Your previous answer was rejected. Fix these problems and answer again:",
      ...problems.map(p => `- ${p}`)
    );
  }
  return [
    { role: "system", content: systemPrompt },
    { role: "user", content: task.join("\n") }
  ];
}

export function parseEntries(content) {
  let text = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  // Chat models sometimes add a sentence around the JSON. Take what is between the outermost braces.
  if (!text.startsWith("{") && !text.startsWith("[")) {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start !== -1 && end > start) text = text.slice(start, end + 1);
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("The answer is not valid JSON.");
  }
  const entries = Array.isArray(parsed) ? parsed : parsed?.entries;
  if (!Array.isArray(entries)) throw new Error('The answer must be a JSON object with an "entries" array.');
  return entries.slice(0, MAX_ENTRIES).map((entry, index) => {
    if (typeof entry?.title !== "string" || typeof entry?.summary !== "string") {
      throw new Error(`Entry ${index + 1} needs a "title" and a "summary".`);
    }
    return entry;
  });
}

// The entries of a release: the site generates the ids, and the release supplies product, version and date.
export function assembleEntries(drafts) {
  return drafts.map(draft => {
    const entry = {
      category: draft.category,
      tags: Array.isArray(draft.tags) ? draft.tags : [],
      title: draft.title.trim(),
      summary: draft.summary.trim()
    };
    if (typeof draft.details === "string" && draft.details.trim()) entry.details = draft.details.trim();
    return entry;
  });
}

// The Copilot CLI has no system role, so both messages become one prompt.
export function messagesToPrompt(messages) {
  const prompt = messages.map(message => message.content).join("\n\n---\n\n");
  if (prompt.length > MAX_PROMPT_LENGTH) throw new Error("The prompt is too large for the Copilot CLI.");
  return prompt;
}

/**
 * Runs the GitHub Copilot CLI non-interactively. In GitHub Actions it authenticates with GITHUB_TOKEN when the job has
 * the `copilot-requests: write` permission. The model must only answer with text, so everything else is locked down:
 * every tool kind is denied (deny rules win over everything), the temp directory is off limits, and the caller runs it
 * in an empty directory. The CLI auto-approves reads inside its working directory and "read-only" shell commands, so
 * the empty directory matters as much as the flags. The version is pinned in the workflow, so no auto-update.
 */
export const COPILOT_ARGS = [
  "-s",
  "--no-ask-user",
  "--no-auto-update",
  "--disallow-temp-dir",
  "--deny-tool=shell",
  "--deny-tool=write",
  "--deny-tool=read",
  "--deny-tool=url",
  "--deny-tool=memory"
];

export async function callCopilotCli({ prompt, run }) {
  const output = await run("copilot", ["-p", prompt, ...COPILOT_ARGS]);
  if (typeof output !== "string" || output.trim() === "") throw new Error("The Copilot CLI returned no content.");
  return output;
}
