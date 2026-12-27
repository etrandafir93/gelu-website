# transylvaniantours.com

The website of Gelu Trandafir — private tours in Romania.

A static site: plain HTML, CSS and a little vanilla JavaScript. [Eleventy](https://www.11ty.dev/) runs only at build time to assemble the pages and turn blog posts written in Markdown into HTML. There is no front-end framework and nothing to run on a server.

## Run it locally

```bash
npm install
npm run dev      # http://localhost:8080, reloads when you save a file
npm run build    # writes the finished site to _site/
```

## Write a blog post

1. Copy `src/blog/_template.md.example` to `src/blog/your-post-name.md`.
   The file name becomes the address: `/your-post-name/`.
2. Fill in the part between the `---` lines (title, date, categories, photo).
3. Write the story underneath in Markdown. Put photos in `src/assets/img/blog/`.
4. Commit and push. The post appears on the blog page, on the homepage ("From my travel notebook") and under "More from my notebook" on related posts.

Useful front-matter fields:

| Field | What it does |
|---|---|
| `title`, `date` | Required. Newest posts come first. |
| `categories` | e.g. `[People, Maramureș]` — these become the filter buttons on the blog page. |
| `image`, `imageAlt`, `imageCaption` | The big photo at the top. `imageAlt` describes it for people who can't see it. |
| `excerpt` | One or two sentences for the blog page and Google. |
| `lang: fr` | Lists the post under "En français". |
| `draft: true` | Hides the post until it's ready. |

An image on its own line with a title — `![alt](/assets/img/blog/x.jpg "Caption")` — is shown with a caption underneath.

## Move the old WordPress posts over (once)

```bash
npm run import:wordpress -- --download-images
```

This copies all posts from the current WordPress site into `src/blog/*.md`, saves their photos into `src/assets/img/blog/`. Posts keep their old WordPress addresses (`/sighet-memorial/`), so no redirects are needed for them.

Existing files are skipped. Add `--force` to overwrite them — careful, that also replaces posts already edited here, such as the Danube Delta one. Skim the results afterwards: the old theme left bits of widgets in some posts.

## Where things are

```
src/
  index.njk, about.njk, guest-stories.njk, plan-my-trip.njk   pages
  tours/                     one page per trip idea
  romania-explained/         the map page and theme pages (Communism & 1989)
  blog/                      blog posts, one Markdown file each
  blog.njk                   the blog listing
  thank-you.njk, 404.njk     form confirmation and "not found" pages
  _includes/layouts/         page frame (base.njk) and blog post layout (post.njk)
  _includes/partials/        header, footer, cookie bar, map, story grid
  _data/                     site.json (phone, email…), stories.json (guest reviews), map.json (pins and routes)
  assets/css/site.css        shared styles (most page styling is inline, as designed)
  assets/js/site.js          menu, "Read more", filters, cookie bar, the map
  assets/img/                photos
scripts/import-wordpress.mjs WordPress → Markdown importer
```

- **Add a guest review:** add an entry to `src/_data/stories.json`.
- **Add a pin to the map:** add an entry to `src/_data/map.json` (`x`/`y` are positions on the 1000-wide map, `left`/`top` the same in %).
- **Phone, email, WhatsApp:** `src/_data/site.json`.

## Deploying

Pushing to `master` deploys automatically: `.github/workflows/deploy.yml` builds the site with Eleventy and publishes `_site/` to GitHub Pages.

One-time setup on GitHub:

1. Push the repo to GitHub.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. For the real domain: **Settings → Pages → Custom domain** → `transylvaniantours.com`, then point the domain's DNS at GitHub Pages (four `A` records, or a `CNAME` for `www`) and tick **Enforce HTTPS**.

You can also re-run a deploy by hand from the **Actions** tab.

Two things GitHub Pages doesn't do, unlike Netlify (`netlify.toml` is still here if you'd rather host there):

- **Forms:** the trip-planning forms are marked up for Netlify Forms. On GitHub Pages, point their `action` at a form service such as Formspree.
- **Addresses:** pages and posts use the same paths as the old WordPress site (`/<post-slug>/`, `/who-we-are/`, `/contact/`, `/destinations/`, `/offer-*/`, `/14-days/`, `/blog/`), French ones under `/fr/`. GitHub Pages can't send redirects, so old addresses with no counterpart (categories, tags, `/sitemap/`, `/private-tours-transylvania/`) will 404 unless handled in front of the site.

## Search and AI discoverability

- **Meta descriptions:** posts use their `excerpt`, or the first paragraph if it is missing (`scripts/seo.mjs`). Set `description:` in a post to override it.
- **Structured data:** `base.njk` adds JSON-LD on every page (organisation on the home pages, breadcrumbs, `BlogPosting` for posts, `TouristTrip` for tours), via the `schemaLd` shortcode in `eleventy.config.js`.
- **Social cards:** Open Graph and Twitter tags on every page; posts use their `image`.
- **`/sitemap.xml`, `/robots.txt`, `/llms.txt`:** generated from `src/sitemap.xml.njk`, `src/robots.njk` and `src/llms.njk` (EN/FR hreflang pairs in the sitemap; AI crawlers allowed). Add `noindex: true` to a page to keep it out of search and the sitemap.

## Before going live

Open questions are marked `[in brackets]` on the pages: price validity year, solo prices, whether the Viscri lunch is included, reply time, deposit terms, privacy-policy link, and which media outlets to name on the About page.
