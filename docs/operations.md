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

## Troubleshooting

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
