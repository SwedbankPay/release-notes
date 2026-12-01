# Release notes

Public site that shows what has been released in Swedbank Pay products, and when. It is a client-side Nuxt 4 app that uses `@swedbankpay/design-guide` and is published as static files, like the other `*.swedbankpay.com` sites.

Everything in this repository is public. The feed holds customer-facing text only.

## Feed

`data/release-notes.json` is the only content source. It is read at build time and validated against [`schema/release-notes.schema.json`](schema/release-notes.schema.json). Merge to `main` publishes it.

```json
{
  "id": "mp-3-1-7-transaction-summary",
  "date": "2026-11-17",
  "product": "Merchant Portal",
  "version": "3.1.7",
  "category": "Transactions",
  "tags": ["NEW"],
  "title": "Transaction summary",
  "summary": "Get a summary of your transactions, including tips and amounts in more than one currency.",
  "details": "Optional extra context shown under Read more."
}
```

- One entry per customer-visible change, not per release. A release can have none, one or several entries, and internal-only changes get none.
- `id` is `<product-slug>-<version with dashes>-<short-slug>` and must be unique.
- `date` is the day the release reached production.
- `product`, `category` and `tags` come from fixed lists in the schema. Add a value to the schema in the same pull request that first uses it.
- The text must never contain Jira keys, links, pull request numbers or GitHub usernames. The validation rejects them.
- Write in English, for customers.

Entries are normally drafted by a release workflow and reviewed in a pull request. Edit the JSON in that pull request to adjust the wording, or add entries by hand.

## Commands

```bash
npm install
npm run dev        # http://localhost:4300
npm run validate   # validate the feed
npm test           # feed validation tests
npm run lint
npm run generate   # validate, then build static files in .output/public
```

`npm run build` and `npm run generate` validate the feed first, so an invalid feed cannot be published.
