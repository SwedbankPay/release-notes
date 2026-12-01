# Contributing

This repository is public and the site is read by customers. Everything you commit, including history, is public.

## Add or change an entry

1. Edit `data/release-notes.json`. Keep the newest entries at the top; the site sorts them anyway.
2. Run `npm run validate` and `npm test`.
3. Open a pull request. The pull request workflow lints, tests and builds the site, and a code owner must approve before merging.
4. Merging to `main` publishes the site.

## Writing an entry

- One entry per customer-visible change, in English, written for the customer. Start from what the customer can now do, not what was built.
- Only releases with a customer or commercial impact need entries. Internal changes, refactoring and test data do not.
- Never include Jira keys, links, pull request numbers, GitHub usernames or internal system names. The validation rejects the first four.
- `date` is the day the release reached production, and `version` is the released version of the product.
- `id` is `<product-slug>-<version with dashes>-<short-slug>`, for example `mp-3-1-7-transaction-summary`, and must be unique.
- `tags`: `NEW` for new capabilities, `IMPROVEMENT` for changes to existing ones, `FIX` for corrected behaviour, `ACTION REQUIRED` when the customer has to do something, and `DEPRECATION` when something is being removed.
- Use `details` only when the summary is not enough. It is shown under "Read more".

## New products, categories and tags

`product`, `category` and `tags` are fixed lists in `schema/release-notes.schema.json`. Add a value in the same pull request that first uses it. A new product also needs a short product slug for its ids.

## Preview locally

```bash
npm install
npm run dev
```

To preview the built site the way GitHub Pages serves it:

```bash
NUXT_APP_BASE_URL=/release-notes/ npm run generate
npx serve .output/public
```
