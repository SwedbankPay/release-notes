# Release notes

Public site that shows what has been released in Swedbank Pay products, and when: <https://swedbankpay.github.io/release-notes/>. It is a client-side Nuxt 4 app that uses `@swedbankpay/design-guide` and is published as static files, like the other `*.swedbankpay.com` sites.

Everything in this repository is public. The feeds hold customer-facing text only. New entries are written by hand after a release, in a pull request that a code owner approves.

## Documentation

- [AGENTS.md](AGENTS.md): the rules for AI assistants and everyone else before committing and pushing to this public repository.
- [CONTRIBUTING.md](CONTRIBUTING.md): how to add and edit entries after a release, the rules for the text, and how a product repository connects.
- [docs/how-it-works.md](docs/how-it-works.md): the pieces, the flow, the data model, the decisions and the known limits.
- [docs/operations.md](docs/operations.md): repository settings, publishing, the GitHub App, Copilot, pinning, troubleshooting and local development.

## The feeds

Each product has its own feed in `data/<product-slug>.json` (Merchant Portal: `data/mp.json`), with its releases and their entries. The feeds are read at build time and validated against [`schema/release-notes.schema.json`](schema/release-notes.schema.json). A release looks like this:

```json
{
  "version": "3.1.7",
  "date": "2026-11-17",
  "technical": true,
  "entries": [
    {
      "category": "Transactions",
      "tags": ["NEW"],
      "title": "Transaction summary",
      "summary": "Get a summary of your transactions, including tips and amounts in more than one currency.",
      "details": "Optional extra context shown under Read more."
    }
  ]
}
```

## Commands

```bash
npm install
npm run dev        # http://localhost:4300
npm run validate   # validate all feeds
npm test           # unit tests
npm run lint
npm run generate   # validate, then build static files in .output/public
```

`npm run build` and `npm run generate` validate the feeds first, so an invalid feed cannot be published.
