# Contributing

This repository is public and the site is read by customers. Everything you commit, including history, is public.

## After a release

Release notes are added by hand after a product's release has reached production. Anyone with write access can do it, in the browser or locally.

1. Open the release in the product's repository. Decide which changes a customer can see or is affected by. Write one entry for each, and leave the rest.
2. Add the release at the top of `releases` in the product's feed in `data/`, for example `data/mp.json` for Merchant Portal. `npm run release -- mp 3.2.0 2026-12-02` adds an empty one, or copy this and change it:

   ```json
   {
     "version": "3.2.0",
     "date": "2026-12-02",
     "technical": true,
     "entries": [
       {
         "category": "Transactions",
         "tags": ["NEW"],
         "title": "A short, customer-friendly title",
         "summary": "One or two sentences about what the customer can now do."
       }
     ]
   }
   ```

   `technical: true` adds the generic "Technical improvements" entry for everything customers do not see. Remove the line if the release had no such changes. Write one item in `entries` for each customer-visible change.

   If the release is only in stage so far, add `"environment": "stage"` (or run `npm run release -- mp 3.2.0 2026-12-02 stage`). When it reaches production, remove the line (or set it to `"production"`) and change `date` to the production date.
3. Run `npm run validate` and `npm test` if you work locally. The pull request check runs them anyway.
4. Open a pull request. It is checked automatically, and the check says exactly what is wrong, and where, if the JSON or the text is not valid. A code owner reads the wording and approves. Merging to `main` publishes the site.

**In the browser:** open `data/mp.json` on GitHub, choose the pencil, change the file and commit to a new branch, then open the pull request. Mind the commas between items and the quotation marks around text. If the JSON is broken (a missing or extra comma, a missing `]` or `}`, curly quotes), the check fails and shows the line and what to fix, also next to the line under **Files changed**. To change an existing pull request, open it, choose **Files changed**, and edit the file on its branch. Change only the text inside the quotation marks.

**With help from the editor:** press `.` on the repository page (or open it in VS Code) to edit with suggestions and checks. The feed refers to its schema, so the editor lists the allowed categories and tags, and marks mistakes while you type.

## Field reference

A feed file has a `product` and a list of `releases`. Everything below is checked by the schema in [`schema/release-notes.schema.json`](schema/release-notes.schema.json), and the editor shows the same descriptions when you pick a value.

### Release

| Field | Required | Allowed values |
|---|---|---|
| `version` | Yes | Three numbers separated by dots, for example `3.2.0`. A version can only appear once |
| `date` | Yes | The day the release reached its environment, as `YYYY-MM-DD`, for example `2026-12-02` |
| `environment` | No | One of the environments below. Leaving it out means `production` |
| `technical` | No | `true` or `false`. `true` adds the generic "Technical improvements" entry. `false` or leaving it out adds nothing |
| `entries` | No | A list of entries. A release needs at least one entry, or `"technical": true` |

### Environments

| Environment | Use it when |
|---|---|
| `production` | The release is in production and available to customers. The default when the field is left out |
| `stage` | The release is only in stage, being tested. Change it to production, or remove the line, and update the date when it goes live |

The page shows production releases by default. Stage releases are shown with a `STAGE` badge when "Stage" or "All environments" is chosen in the environment filter, so the page can also be used internally to see what is where. The feeds are public, so stage releases follow the same text rules.

### Entry

| Field | Required | Allowed values |
|---|---|---|
| `category` | Yes | Exactly one of the categories below |
| `tags` | Yes | One or more of the tags below, without duplicates |
| `title` | Yes | 5 to 90 characters. Must be different from the other titles in the release |
| `summary` | Yes | 10 to 280 characters |
| `details` | No | 10 to 1200 characters. Shown under "Read more" |

Other fields are not allowed. Ids are generated from the product, the version and the title.

### Categories

| Category | Use it for |
|---|---|
| `Transactions` | Transactions, payments and their detail pages |
| `Reports` | Reports, reconciliations and settlements |
| `Statistics` | Statistics and dashboards |
| `Terminals` | Terminals and terminal management |
| `Stores` | Stores, store setup and payment methods |
| `Activation` | Activation and onboarding of new customers |
| `Users and contact` | Users, access, contact and support pages |
| `General` | Anything else, such as general improvements across the product |

"Technical improvements" is also shown as a category on the page, but it is added by `"technical": true` and cannot be chosen for an entry.

### Tags

| Tag | Use it when |
|---|---|
| `NEW` | A new capability |
| `IMPROVEMENT` | A change to something that already existed |
| `FIX` | A corrected error |
| `ACTION REQUIRED` | The customer has to do something |
| `DEPRECATION` | Something is being removed |
| `EXPERIMENTAL` | An early version that may change, and may not be available to all customers yet |

### Text rules

`title`, `summary` and `details` are rejected if they contain:

- a Jira key such as `BS-1234` (in any case)
- a link or domain name, such as `https://…`, `www.…` or a name ending in `.com`, `.net`, `.org`, `.io`, `.se`, `.no`, `.dk`, `.fi`, `.local` or `.internal`
- a pull request number such as `#123` or `PR 123`
- a username or e-mail address (anything with `@` before a character)
- a long string without spaces (24 characters or more) that looks like a token

Ordinary customer text passes. A few normal terms can match, such as a product code like `ISO-20022`, which looks like a Jira key. Reword them if the check complains.

## Writing an entry

- One entry per customer-visible change, in English, written for the customer. Start from what the customer can now do, not what was built.
- Only releases with a customer or commercial impact need entries of their own. Everything customers do not see (dependency updates, refactoring, tests, mock data, internal tooling) is covered by `"technical": true`, which adds one generic entry per release with fixed wording. It never names packages, versions, vulnerabilities or what a security update fixed, so do not write such an entry by hand.
- Never include Jira keys, links or host names, pull request numbers, GitHub usernames, e-mail addresses or internal system names. The validation rejects all of these except internal system names.
- `date` is the day the release reached its environment (production, or stage while `"environment": "stage"`), and `version` is the released version of the product, written as `3.2.0`. A version can only appear once.
- `category` and `tags` are chosen from the lists in the field reference above. Pick the one tag that fits best; use two only when a change is really both, such as `NEW` and `ACTION REQUIRED`.
- Use `details` only when the summary is not enough. It is shown under "Read more".
- Titles must be different within a release. The site gives each entry an id from the product, the version and the title, so there is nothing to invent.

## New products, categories and tags

`product`, `category` and `tags` are fixed lists in `schema/release-notes.schema.json`. Add a value in the same pull request that first uses it. A new product also needs a feed file `data/<slug>.json` with its product name and its releases, where the slug is a short name such as `mp`, and its first releases written by hand.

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
