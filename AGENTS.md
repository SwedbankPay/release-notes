# Agent guidance

This repository is **public** and its pages are read by customers. Everything committed, including history, commit messages and author e-mail addresses, is public and cannot be taken back.

## Before every commit and push

1. Run `npm run check:public` and fix every error. It checks the added lines, file names, commit messages and the author and committer e-mail addresses of the commits that are not on `main` yet.
2. Read the diff (`git diff origin/main`, including new files) and the commit message yourself. The check is a safety net, not a guarantee. Look for secrets, tokens and keys, private e-mail addresses, internal host names, URLs or system names, Jira keys, pull request numbers, GitHub usernames, local paths, customer or merchant data, and names of internal repositories.
3. Tell the user what you checked and what you found before you commit or push, and never push anything unclear.
4. Never use `check-public: ignore` to silence a real finding.

Use a GitHub noreply address as the Git e-mail. If `git config user.email` is a private address, stop and ask the user before committing.

## Content rules

- Release notes are customer-facing, in English, and written from what the customer can now do. See [CONTRIBUTING.md](CONTRIBUTING.md).
- Internal changes are covered by `"technical": true` on the release. Do not describe them, and never name packages, versions or vulnerabilities.
- The product, categories and tags are fixed lists in [`schema/release-notes.schema.json`](schema/release-notes.schema.json).

## Checks

- `npm run validate`, `npm run lint` and `npm test` run on every pull request, together with `npm run check:public`.
- Do not commit, push, open pull requests or merge unless the user explicitly asks you to. Use a new branch for each pull request.
- Do not change `.github/workflows/`, the ruleset or the GitHub App setup without explaining the effect first. The draft workflow runs in product repositories with their secrets, which is why callers pin it to a full commit SHA.
