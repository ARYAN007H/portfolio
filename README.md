# Aryan™ Press — portfolio

A static portfolio styled as a riso-printed catalogue: ink on paper, with a front page, project spec sheets, tear-off download slips and an optional dark “ink” mode. No framework and no build step, just HTML, CSS and a little JavaScript — plus one tiny serverless function for the live catalogue.

## Live catalogue

GitHub is the source of truth. The front page asks `/api/catalogue` (a Cloudflare Pages Function) for every **public, non-fork, non-archived** repository owned by `ARYAN007H`, plus each repo's latest release, then renders:

- the project cards, language filter tabs, pinned board, statistics and language shelf;
- each card's title, blurb, stack tag, stars, language and push date;
- the download slips and latest-release details on each project sheet.

The counts in `index.html` are placeholders (or a static fallback) — nothing is hardcoded. Delete a repository, make it private, archive it, or fork it, and its card, pin, counts and shelf bar disappear on the next load. If a repo disappears, its old spec sheet shows a “Taken off the shelf” notice instead of stale details.

### How a repo gets a card

| Repo state | What happens |
| --- | --- |
| Public, non-fork, non-archived, listed in `projects-data.js` | Curated title, blurb, tags, stamp/badge, pin and spec-sheet link. |
| Public, non-fork, non-archived, **not** listed in `projects-data.js` with a description | Automatic card in the catalogue; opens the generic sheet at `projects/repo.html?repo=<name>`. |
| Public with no description and not curated | Skipped (quality gate). |
| In `exclude` (`portfolio`, `homebrew-tap`) | Never shown. |
| Fork, private, or archived on GitHub | Filtered out. Archived repos (such as Musico, superseded by Music0) stay in GitHub’s archive, not the drawer. |

`projects-data.js` is only the editorial layer: names, voice, stack tags, badges, pins, and the `exclude` list. Keys are GitHub repo names, matched case-insensitively.

### `functions/api/catalogue.js`

A Cloudflare Pages Function mapped to `GET /api/catalogue`:

- reads public repos via the GitHub REST API and the latest release per repo;
- filters out forks, archived repos, private/internal repos and excluded names;
- caches the result at the edge for 5 minutes (`caches.default`), with a day-long stored copy used as a stale fallback if GitHub is rate-limited or down;
- falls back to a bundled last-known snapshot (`functions/api/catalogue-snapshot.js`) if GitHub fails on a cold cache, so the front page never shows an empty drawer;
- uses the optional `GITHUB_TOKEN` Pages secret (read-only public access is enough) to raise GitHub's rate limit.

Add `GITHUB_TOKEN` under **Pages project → Settings → Variables and Secrets** to keep the catalogue fresh on every edge node. Without it, the function still works from its cache + snapshot, but refreshes are subject to GitHub's shared unauthenticated limit (60 requests/hour, and each build uses one per project plus one for the repo list).

For local previews and non-Pages hosts, the client falls back to the public GitHub API directly, then to a `localStorage` last-good copy. The static HTML on the front page and spec sheets remains as a no-JS / offline fallback.

## Structure

```
├── index.html                  # front page: hero, live catalogue, journal, language shelf
├── 404.html                    # fallback for missing URLs (GitHub Pages)
├── style.css                   # design system (tokens at the top)
├── fonts.css                   # self-hosted font faces
├── projects-data.js            # curated repo metadata + pins + exclude list
├── script.js                   # theme, live catalogue, filters, tilt, lightbox, nav state
├── functions/
│   └── api/
│       └── catalogue.js        # Cloudflare Pages Function: GET /api/catalogue
├── favicon.svg
├── assets/                     # fonts and screenshots (real captures, mocks are labelled)
├── projects/
│   ├── *.html                  # hand-written spec sheets for curated projects
│   └── repo.html               # generic live sheet for uncurated repos
└── blog/                       # "Offcuts" — a small hand-written blog (own fonts/assets)
```

## Run locally

```bash
python3 -m http.server 8001
# open http://localhost:8001
# blog: http://localhost:8001/blog/
```

The static server has no `/api/catalogue`, so the page falls back to the public GitHub API in your browser. To test the function locally, use Wrangler:

```bash
npx wrangler pages dev . --binding GITHUB_TOKEN=...
```

## Editing

- **Colours, shadows, spacing**: `:root` at the top of `style.css`; dark mode overrides live in `:root[data-theme="dark"]`.
- **Curated copy, pins, badges, exclusions**: `projects-data.js`. To give a new repo a hand-written sheet, add an entry with a `slug`, create `projects/<slug>.html` (copy an existing sheet), set `data-project="<repo name>"` on its `<body>`, and put the category after `·` in `data-kicker="Category · Subtitle"` on the `.spec-kicker`.
- **No count edits needed**: project totals, download counts, live links and language shelf are computed from GitHub at render time.
- **Bump `?v=`** on `style.css`, `script.js` and `projects-data.js` in every page when you change those files, so browsers fetch the new versions.
- Spec sheets expect a live position kicker, stars/updated/latest-release values and next-card link to be filled in by `script.js`; the static HTML keeps sensible fallbacks.

## Deploying

Static hosting plus the Pages Function: deploy the repository root to Cloudflare Pages (build command: none; output directory: `/`). Add an optional `GITHUB_TOKEN` environment secret in the Pages project settings. The blog has its own Pages project rooted at `blog/`, live at `blog.humon.is-a.dev`; the `/blog/` copy stays as part of the GitHub Pages mirror. `sitemap.xml` lists the canonical project URLs; `llms.txt` describes the site for language models.

## Type

Fraunces, Space Mono and Caveat, self-hosted in `assets/fonts/`.
