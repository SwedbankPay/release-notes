// Checks what is about to be published. This repository and its history are public, so nothing sensitive may be
// committed. The rules are deliberately simple and cheap to run before every commit and push, and in the pull request
// check. They are a safety net, not a guarantee: read your diff too. A line that contains "check-public: ignore" is
// skipped, for a reviewed false positive.

const IGNORE_MARKER = "check-public: ignore";

// Added text is checked line by line.
const TEXT_RULES = [
  {
    name: "private key",
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/
  },
  {
    name: "token or key",
    pattern:
      /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+)\b/
  },
  {
    name: "credential in a connection string or header",
    pattern: /\b(?:AccountKey|SharedAccessKey|SharedAccessSignature)=|\bBearer [A-Za-z0-9._~+/-]{20,}/
  },
  {
    name: "value assigned to a secret-like name",
    pattern:
      /\b(?:password|passwd|secret|token|api[_-]?key|client[_-]?secret)\b["']?\s*[:=]\s*["'][^"'\s$<{][^"']{7,}["']/i
  },
  {
    name: "e-mail address",
    pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/,
    allowed: /@(?:users\.noreply\.github\.com|example\.(?:com|org|net))$|^noreply@github\.com$/i
  },
  {
    name: "internal host or address",
    pattern:
      /(?:\b(?:[\w-]+\.){2,}|(?:https?:\/\/|@)[\w-]+\.)(?:local|internal|corp|lan|intranet)\b(?![\w-])|\b(?:[\w-]+\.)+(?:azurewebsites\.net|blob\.core\.windows\.net|database\.windows\.net|vault\.azure\.net|atlassian\.net|slack\.com)\b|\bdev\.azure\.com\b|\b(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/i
  },
  {
    name: "local file path",
    pattern: /(?:\/Users\/|\/home\/)[A-Za-z0-9._-]+\/|[A-Za-z]:\\Users\\/
  }
];

// Only a warning: it may be fine, but check that the other repository is public and meant to be mentioned.
const WARNING_RULES = [
  {
    name: "mentions another SwedbankPay repository",
    pattern: /\bSwedbankPay\/(?!release-notes\b)[\w.-]+/
  }
];

// Files that must never be committed, whatever they contain.
const FORBIDDEN_PATHS = [
  { pattern: /(^|\/)\.env(\.|$)/, name: "environment file" },
  { pattern: /\.(pem|key|p12|pfx|jks|kdbx)$/i, name: "key or certificate file" },
  { pattern: /(^|\/)\.npmrc$/, name: ".npmrc (may hold a token)" },
  { pattern: /(^|\/)(playwright\/\.auth|\.auth)(\/|$)/, name: "saved login state" },
  { pattern: /(^|\/)(id_rsa|id_ed25519)(\.pub)?$/, name: "SSH key" }
];

// Author and committer addresses are published with every commit.
const ALLOWED_COMMIT_EMAIL = /@users\.noreply\.github\.com$|^noreply@github\.com$|@swedbankpay\.com$/i;

export function checkText(text, location = "") {
  const findings = [];
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (line.includes(IGNORE_MARKER)) continue;
    const where = location ? `${location}:${index + 1}` : `line ${index + 1}`;
    for (const rule of TEXT_RULES) {
      const matches = line.match(new RegExp(rule.pattern.source, `${rule.pattern.flags.replace("g", "")}g`)) ?? [];
      for (const match of matches) {
        if (rule.allowed?.test(match)) continue;
        findings.push({ severity: "error", where, rule: rule.name, sample: redact(match) });
      }
    }
    for (const rule of WARNING_RULES) {
      const match = line.match(rule.pattern);
      if (match) findings.push({ severity: "warning", where, rule: rule.name, sample: match[0] });
    }
  }
  return findings;
}

export function checkPath(path) {
  const rule = FORBIDDEN_PATHS.find(({ pattern }) => pattern.test(path));
  return rule ? [{ severity: "error", where: path, rule: `must not be committed: ${rule.name}`, sample: "" }] : [];
}

export function checkCommit({ hash, authorEmail, committerEmail, message }) {
  const where = `commit ${hash.slice(0, 7)}`;
  const findings = [];
  for (const [role, email] of [
    ["author", authorEmail],
    ["committer", committerEmail]
  ]) {
    if (email && !ALLOWED_COMMIT_EMAIL.test(email)) {
      findings.push({
        severity: "error",
        where,
        rule: `${role} e-mail is not a GitHub noreply or Swedbank Pay address`,
        sample: redact(email)
      });
    }
  }
  findings.push(...checkText(message, `${where} message`));
  return findings;
}

// Reports enough to find the problem without printing a whole secret into a log.
function redact(value) {
  return value.length <= 12 ? value : `${value.slice(0, 6)}…${value.slice(-3)}`;
}
