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
3. Run `npm run validate` and `npm test` if you work locally. The pull request check runs them anyway.
4. Open a pull request. It is checked automatically, and the check says exactly what is wrong, and where, if the JSON or the text is not valid. A code owner reads the wording and approves. Merging to `main` publishes the site.

**In the browser:** open `data/mp.json` on GitHub, choose the pencil, change the file and commit to a new branch, then open the pull request. Mind the commas between items and the quotation marks around text. To change an existing pull request, open it, choose **Files changed**, and edit the file on its branch. Change only the text inside the quotation marks.

**With help from the editor:** press `.` on the repository page (or open it in VS Code) to edit with suggestions and checks. The feed refers to its schema, so the editor lists the allowed categories and tags, and marks mistakes while you type.

## Writing an entry

- One entry per customer-visible change, in English, written for the customer. Start from what the customer can now do, not what was built.
- Only releases with a customer or commercial impact need entries of their own. Everything customers do not see (dependency updates, refactoring, tests, mock data, internal tooling) is covered by `"technical": true`, which adds one generic entry per release with fixed wording. It never names packages, versions, vulnerabilities or what a security update fixed, so do not write such an entry by hand.
- Never include Jira keys, links or host names, pull request numbers, GitHub usernames, e-mail addresses or internal system names. The validation rejects all of these except internal system names.
- `date` is the day the release reached production, and `version` is the released version of the product, written as `3.2.0`. A version can only appear once.
- `tags`: `NEW` for new capabilities, `IMPROVEMENT` for changes to existing ones, `FIX` for corrected behaviour, `ACTION REQUIRED` when the customer has to do something, and `DEPRECATION` when something is being removed.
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
