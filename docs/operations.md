# Operations

How the repository is configured and maintained. How it works is in [how-it-works.md](how-it-works.md), and how to write entries is in [CONTRIBUTING.md](../CONTRIBUTING.md).

## Repository settings

These settings protect a public page that customers trust. Check them if something looks off.

- **Ruleset "Protect main"**, stored in [`.github/rulesets/protect-main.json`](../.github/rulesets/protect-main.json) (Settings → Rules → Rulesets → New ruleset → Import a ruleset). `main` cannot be deleted or force-pushed, and changes go through a pull request with one approval, code owner review, approval of the latest push, resolved conversations and a passing "Validate and build" check. Repository admins can bypass it for pull requests only (never for direct pushes), for urgent fixes.
- **Code owners** are in [`.github/CODEOWNERS`](../.github/CODEOWNERS). A code owner needs write access, and cannot approve their own pull request, so there must be at least two.
- **Settings → Actions → General:** require approval for all outside collaborators' workflow runs, set the default workflow permissions to read-only, and leave "Allow GitHub Actions to create and approve pull requests" off.
- **Settings → Environments → `github-pages`:** only `main` may deploy.
- **Settings → Pages:** source "GitHub Actions", with "Enforce HTTPS" on.
- The repository is public. Commits carry the author's e-mail address, so use a GitHub noreply address (`<id>+<user>@users.noreply.github.com`) and, in GitHub → Settings → Emails, turn on "Keep my email addresses private" and "Block command line pushes that expose my email".

## Publishing

Merging to `main` runs `deploy.yml`: it tests, builds with `nuxt generate` and deploys to GitHub Pages at <https://swedbankpay.github.io/release-notes/>. The workflow takes the base path and the site address from the Pages configuration, so a custom domain needs no code change.

**Custom domain** (for example `release-notes.swedbankpay.com`): ask infrastructure for a DNS `CNAME` record pointing to `swedbankpay.github.io`, then set the custom domain in Settings → Pages and keep "Enforce HTTPS" on.

**Share preview:** the image shown when the link is shared is [`public/og-image.png`](../public/og-image.png) (1200×630), and the tags are in `nuxt.config.js`. Replace the file to change it. Chat tools cache previews, so an old link may keep the old image for a while.

## Connecting a product

See "Connect another repository" in [CONTRIBUTING.md](../CONTRIBUTING.md). The product repository needs a variable with the app's client id, a secret with its private key, a job that calls the shared workflow, and a pinned commit.

### The GitHub App

The draft workflow writes to this repository with a short-lived token from a GitHub App owned by the organisation, so nothing depends on a person's account.

- **App settings:** repository permissions Contents and Pull requests set to **Read and write** (Metadata read-only is added automatically), no webhook needed, and installable on the organisation only.
- **Install:** the app's settings → Install App → the `SwedbankPay` organisation → Only select repositories → `release-notes`.
- **Private key:** generate it in the app's settings and add it, whole with the `BEGIN` and `END` lines, as the secret `RELEASE_NOTES_APP_PRIVATE_KEY` in the product repository. The client id is not secret and goes in the variable `RELEASE_NOTES_APP_CLIENT_ID`. Never paste the key anywhere else.
- The workflow creates the token with `actions/create-github-app-token`, limited to this repository, inside the same job that uses it, because a job output that holds a secret is not passed on to another job.
- To rotate the key, generate a new one, replace the secret, then delete the old key in the app's settings.

### Copilot

The AI draft uses the Copilot CLI with the job's `GITHUB_TOKEN`. The organisation policy "Allow use of Copilot CLI billed to the organization" must be on, and usage is billed to the organisation (a cost centre can cap it). The calling job needs the permission `copilot-requests: write`.

The CLI version is pinned in `.github/workflows/draft-release-notes.yml`, and installed without install scripts. To update it, change the version, then run the draft workflow from a product repository with `dry-run` and check the result. The restrictions on the model (all tools denied, an empty working directory, a minimal environment) are in `lib/draft-ai.js` and `scripts/draft-release-notes.mjs`, and are tested in `tests/draft-ai.test.mjs`. Do not loosen them without a reason: the CLI approves reads inside its working directory without asking.

### Pinning

A product repository calls the shared workflow with a full commit SHA of this repository, never `@main`. The workflow runs there with that repository's secrets, so a change here must not start running in a product's releases without them seeing it. The script is checked out at the same commit as the workflow, so the pin covers both. To bump it, get the new SHA with `gh api repos/SwedbankPay/release-notes/commits/main --jq .sha`, read the changes with `https://github.com/SwedbankPay/release-notes/compare/<old-sha>...<new-sha>`, and replace the SHA in the product repository.

## Checking for sensitive content

The repository is public, so `npm run check:public` (`scripts/check-public.mjs`, rules in `lib/check-public.js`) runs in the pull request check and, optionally, as a pre-push hook (`git config core.hooksPath .githooks`). It fails on keys and tokens, private e-mail addresses (in the content and as commit author or committer), internal addresses, local paths and files such as `.env` or `.pem`. A finding blocks the merge. Fix the content, or for a reviewed false positive add `check-public: ignore` on the line. If something sensitive was pushed, treat it as leaked: revoke the secret first, then remove it from the history.

## Troubleshooting

- **The check fails on "author e-mail is not a GitHub noreply or Swedbank Pay address".** A commit was made with a private e-mail address. Set `git config user.email` to your GitHub noreply address and rewrite the commits of the pull request, for example with `git rebase origin/main --exec "git commit --amend --reset-author --no-edit"`, then force-push the branch.

- **The draft job fails with "client id or RELEASE_NOTES_APP_PRIVATE_KEY is missing".** The variable or the secret is not set in the product repository.
- **The draft job fails when creating the token.** The app is not installed on this repository, the client id and key do not belong together, or the key was pasted incompletely.
- **The draft job fails with "No AI draft".** Copilot is not enabled for the organisation, the job lacks `copilot-requests: write`, or the answer was rejected twice by the schema or the sensitive-content check (the log says why). No pull request is opened. Write the release by hand.
- **The draft job fails with a 403 or 404 when pushing or opening the pull request.** The app lacks Contents or Pull requests write access on this repository.
- **A re-run did nothing.** If the version is already in the feed, or the branch `<slug>/<version>` exists, nothing is drafted again.

- **The check fails with "is not valid JSON".** The message gives the line, the column and what to fix, such as a missing comma, a comma after the last item, a missing `]` or `}`, or curly quotes. On a pull request the same error is shown next to the line under **Files changed**.
- **The check fails with "must not be published".** The text contains a Jira key, link, host name, pull request number, username, e-mail address or a long token-like string. Reword it. A few ordinary terms can match, such as a product code like `ISO-20022`; rephrase them.
- **The check fails on a release.** The message says which one. A version can only appear once, a release needs at least one entry or `"technical": true`, and titles must be different within a release.
- **The check fails on a category or tag.** They are fixed lists in `schema/release-notes.schema.json`. Add the value in the same pull request if it is new.
- **A pull request cannot be merged.** It needs one approval from a code owner other than its author, a passing check and resolved conversations. Repository admins can bypass the approval for urgent fixes.
- **The page did not update after a merge.** Look at the "Deploy to GitHub Pages" run in the Actions tab.

## Local development

```bash
npm install
npm run dev        # http://localhost:4300
npm run validate   # validate all feeds
npm test           # unit tests
npm run lint
npm run release -- <slug> <version> <date>   # add an empty release to a product's feed
npm run generate   # validate, then build static files in .output/public
```

`npm run generate` validates first, so an invalid feed cannot be published. To preview with the Pages base path, run `NUXT_APP_BASE_URL=/release-notes/ npm run generate`, and serve `.output/public` under `/release-notes/`.
