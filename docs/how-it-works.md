# How it works

The public page <https://swedbankpay.github.io/release-notes/> shows what has been released in Swedbank Pay products, and when. This document explains how the pieces fit together and why they were built this way. How to run and maintain it is in [operations.md](operations.md), and how to write entries is in [CONTRIBUTING.md](../CONTRIBUTING.md).

## The pieces

| Piece | Where | Purpose |
|---|---|---|
| The site | `app/` (Nuxt 4, client-side, `@swedbankpay/design-guide`) | Shows the entries with search and filters, grouped per release |
| The feeds | `data/<product-slug>.json` | One file per product, the only content source |
| The schema | `schema/release-notes.schema.json` | Allowed products, categories and tags, and the filter that rejects text that must not be public |
| The validation | `lib/validate-feed.js`, `lib/json-error.js`, `npm run validate` | Checks that every feed is valid JSON (with the line and a hint if not) and matches the schema; runs on every pull request and before every build |
| The helper | `npm run release` | Adds an empty release (with the generic technical entry on) at the top of a feed |
| The draft workflow | `.github/workflows/draft-release-notes.yml`, `scripts/draft-release-notes.mjs`, `lib/draft-*.js`, `prompts/` | Called by a product repository when a release reaches production; opens a draft pull request here (optional) |
| Build and deploy | `.github/workflows/pull-request.yml`, `deploy.yml` | Validate and build on pull requests; publish to GitHub Pages on merge to `main` |

## The flow

1. A product's release reaches production.
2. Someone reads the release and writes entries for the customer-visible changes in the product's feed, plus the generic "Technical improvements" entry for the rest. See "After a release" in [CONTRIBUTING.md](../CONTRIBUTING.md).
3. They open a pull request. The check validates the feeds and builds the site, and says what is wrong if the text or JSON is not valid.
4. A code owner reads the wording and approves. Merging to `main` builds and publishes the site.

Nothing is published without a person approving the text, because the page is public and customers trust it.

## The data model

A feed is one file per product: a `product` name and a list of `releases`. A release has a `version`, a `date`, an optional `environment`, an optional `technical` flag and a list of `entries`, and an entry has `category`, `tags`, `title`, `summary` and optionally `details`. See [CONTRIBUTING.md](../CONTRIBUTING.md) for the rules.

- **One feed per product.** New releases are added at the top of the file, so a single shared file would make pull requests from different products conflict. With one file per product they never do. The site merges the files at build time.
- **Grouped by release.** The version and date are written once per release, not for every entry, and the entries only carry what is specific to them. The site turns each release into entries with a generated id (`<slug>-<version>-<title>`, where the slug is the file name), so nobody invents ids. This keeps what people write short, and it suits adding a whole release automatically later.
- **`version`** and **`date`** say which release and when (the day it reached its environment). The site groups entries per product and version and sorts by date, then version.
- **`environment`** is `production` (the default) or `stage`. It lets the page be used internally to see what is in stage and what is in production. The page shows production by default, and stage releases, with a `STAGE` badge, only when chosen in the environment filter. When a stage release goes live, the field is removed and the date updated, so the release keeps its entries and ids.
- **`category`** is the area of the product, and **`tags`** is the kind of change (`NEW`, `IMPROVEMENT`, `FIX`, `ACTION REQUIRED`, `DEPRECATION`, `EXPERIMENTAL`). The category list is shared by all products and grows with a pull request when a product needs a new one. It can be made per product later.
- **`technical: true`** adds an umbrella entry "Technical improvements" for everything customers do not see, with fixed generic wording that never names packages, versions or what a security update fixed. It means every release shows up on the page, even if it only had internal changes.
- **The editor knows the format.** Each feed refers to the schema, so VS Code and github.dev (press `.` on the repository page) suggest categories and tags and mark mistakes while typing.

## Decisions and why

- **Static site on GitHub Pages**, at `swedbankpay.github.io/release-notes`. It is free, needs no infrastructure, and is a static build, so it can move to Azure storage or a `*.swedbankpay.com` domain later without changing the site.
- **A public repository.** The page is public, and this follows the other public Swedbank Pay sites. Everything committed, including history, is public, and the schema's text filter is a safety net against internal wording ending up here. The reviewer is the real control.
- **Entries are written by hand at first.** It needs nothing from the product repositories and no tokens, and a person reads every word anyway. Opening the pull request automatically is possible later (see below).
- **A client-side app.** The server build failed with the current Nuxt and Vite versions, so the page is rendered in the browser, like the Merchant Portal. Without JavaScript the page shows a message.

## Known limits

- The feeds were backfilled by hand from the release pull requests, from Merchant Portal 3.1.0.
- The date is the day the release was published (UTC), which can differ by a day from the local date near midnight.
- Editing JSON in the browser is fiddly. If it turns out to be too much, one Markdown file per entry would be easier to edit.

## The automatic draft (optional, per product)

Writing the release by hand always works, and the page does not depend on the automation. A product can also open a draft pull request here when a release reaches production:

1. The product's deployment workflow, after the production deploy, calls the shared workflow with the version tag, the product name and the name of its feed.
2. On a runner, the script reads the release's pull requests from the product repository: title, description and changed file names, never code. Pull requests by bots, or that only touch tests, documentation, mocks, tooling and package files, count as internal. If there are any, the release gets `"technical": true`.
3. The other changes go to the GitHub Copilot CLI with `prompts/ai-system-prompt.md`, with the allowed categories and tags and what each is for. It answers with customer-facing entries. The answer is validated against the schema and retried once. If it is still rejected, or Copilot is unavailable, the job fails and no pull request is opened, so there is never an empty draft. The draft must also pass the same rules as `npm run check:public` (no keys, e-mail addresses, internal addresses or local paths, no mention of other repositories). This happens before anything is pushed, because a branch or pull request in a public repository is visible the moment it exists, and the text of the pull request is checked too.
4. A GitHub App owned by the organisation, installed on this repository only, gives a short-lived token. The script pushes the branch `<slug>/<version>` and opens a draft pull request that adds the release to `data/<slug>.json`, with a code owner as reviewer. A re-run keeps what is on an existing branch, so edits by people are not overwritten.
5. People review and edit the wording, mark the pull request ready, and a code owner approves. Merging to `main` builds and publishes the site.

A `dry-run` option shows the draft in the job summary and writes nothing, so the whole chain can be tried against an old release without a release to production. How to connect a product is in [CONTRIBUTING.md](../CONTRIBUTING.md), and the app, Copilot and pinning are in [operations.md](operations.md).

Other ideas for later: more products (decide first which ones belong on a customer-facing page), per-product categories, prerendered HTML and a custom domain.
