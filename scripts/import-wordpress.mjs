#!/usr/bin/env node
// One-off import: copies every post from the WordPress site into src/blog/*.md
//
//   npm run import:wordpress                       # text only, images stay on the old site
//   npm run import:wordpress -- --download-images  # also saves the photos into src/assets/img/blog/
//   npm run import:wordpress -- --force            # overwrite posts that already exist
//
// It also writes src/_redirects so the old addresses (/slug/) point to /blog/slug/.
import fs from "node:fs/promises";
import path from "node:path";
import TurndownService from "turndown";
import domino from "@mixmark-io/domino";

const SITE = process.env.WP_SITE || "https://transylvaniantours.com";
const OUT = process.env.OUT_DIR || "src/blog";
const IMG_DIR = process.env.IMG_DIR || "src/assets/img/blog";
const args = new Set(process.argv.slice(2));
const DOWNLOAD = args.has("--download-images");
const FORCE = args.has("--force");
const ONLY = process.argv.find((a) => a.startsWith("--only="))?.slice(7);

const api = async (p) => {
  const res = await fetch(`${SITE}/wp-json/wp/v2/${p}`);
  if (!res.ok) throw new Error(`${res.status} on ${p}`);
  return { json: await res.json(), total: Number(res.headers.get("x-wp-totalpages") || 1) };
};

const decode = (s) => s
  .replace(/<[^>]+>/g, "")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#8217;|&rsquo;/g, "’")
  .replace(/&hellip;|\[&hellip;\]|\[…\]/g, "…").replace(/\s+/g, " ").trim();

const FRENCH_WORDS = /(^|\s)(les|des|une|est|dans|pour|avec|venez|trouve|bois|paysans|univers|rendez-vous|départ|du|de la)(\s|$)/i;
const isFrench = (t) => /[éèêàçù]/.test(t) || FRENCH_WORDS.test(t);

// Things on the old site that aren't part of the story: review widgets, share buttons, sliders…
const JUNK = /(ti-widget|trustindex|sharedaddy|share-|mfn-|slider|wpcf7|newsletter|ti-|widget)/i;

const td = new TurndownService({ headingStyle: "atx", bulletListMarker: "-", codeBlockStyle: "fenced" });
td.remove(["script", "style", "noscript", "form", "button", "svg"]);
td.addRule("junk", { filter: (n) => n.nodeType === 1 && JUNK.test(n.getAttribute?.("class") || ""), replacement: () => "" });
td.addRule("iframe", { filter: "iframe", replacement: (_, n) => `\n\n<iframe src="${n.getAttribute("src")}" loading="lazy" allowfullscreen></iframe>\n\n` });
td.addRule("figure", {
  filter: "figure",
  replacement: (_, n) => {
    const img = n.querySelector("img"); if (!img) return "";
    const cap = n.querySelector("figcaption");
    const src = img.getAttribute("data-src") || img.getAttribute("src");
    const alt = (img.getAttribute("alt") || "").replace(/"/g, "'");
    return `\n\n![${alt}](${src}${cap ? ` "${decode(cap.innerHTML).replace(/"/g, "'")}"` : ""})\n\n`;
  },
});

async function saveImage(url, slug, i) {
  if (!DOWNLOAD || !url) return url;
  try {
    const ext = path.extname(new URL(url).pathname).toLowerCase() || ".jpg";
    const name = `${slug}${i ? "-" + i : ""}${ext}`;
    const res = await fetch(url); if (!res.ok) return url;
    await fs.writeFile(path.join(IMG_DIR, name), Buffer.from(await res.arrayBuffer()));
    return `/assets/img/blog/${name}`;
  } catch { return url; }
}

// Many posts were made with the old theme's page builder, so the API returns them
// empty. For those, read the text, photos and videos from the public page instead.
const BUILDER_BLOCKS = /\bcolumn_(column|image|image_gallery|video|flat_box|feature_box|photo_box|promo_box|blockquote|quick_fact)\b/;

async function fromBuilder(url) {
  const res = await fetch(url);
  if (!res.ok) return "";
  const root = domino.createDocument(await res.text()).querySelector(".mfn-builder-content");
  if (!root) return "";
  return [...root.querySelectorAll(".mcb-column")]
    // .hide-desktop blocks repeat the same story for phones.
    .filter((block) => BUILDER_BLOCKS.test(block.getAttribute("class")) && !block.closest(".hide-desktop"))
    .filter((block) => !/Follow\s*us\s*on\s*(Facebook|Twitter)/i.test(block.textContent))
    .map((block) => {
      for (const el of block.querySelectorAll("img, iframe")) {
        const lazy = el.getAttribute("data-src");
        if (lazy) el.setAttribute("src", lazy);
      }
      // The theme's class names would trip the JUNK filter below.
      for (const el of block.querySelectorAll("[class]")) el.removeAttribute("class");
      return block.innerHTML;
    })
    .join("\n");
}

const yaml = (v) => JSON.stringify(v);

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  if (DOWNLOAD) await fs.mkdir(IMG_DIR, { recursive: true });
  const cats = Object.fromEntries((await api("categories?per_page=100&_fields=id,name")).json.map((c) => [c.id, decode(c.name)]));

  let posts = []; let page = 1, pages = 1;
  do {
    const r = await api(`posts?per_page=20&page=${page}&_fields=id,slug,link,date,title,excerpt,content,featured_media,categories`);
    posts = posts.concat(r.json); pages = r.total; page++;
  } while (page <= pages);
  console.log(`Found ${posts.length} posts`);

  const redirects = [];
  for (const p of posts) {
    if (ONLY && p.slug !== ONLY) continue;
    const file = path.join(OUT, `${p.slug}.md`);
    redirects.push(`/${p.slug}/  /blog/${p.slug}/  301`);
    if (!FORCE) { try { await fs.access(file); console.log(`skip  ${p.slug} (exists)`); continue; } catch {} }

    let image = "", imageAlt = "";
    if (p.featured_media) {
      try { const m = (await api(`media/${p.featured_media}?_fields=source_url,alt_text`)).json; image = m.source_url; imageAlt = decode(m.alt_text || ""); } catch {}
    }
    image = await saveImage(image, p.slug, 0);

    // The API often returns only an intro for page-builder posts, so always append the builder content too.
    const built = await fromBuilder(p.link);
    // BUILDER_ONLY=1: when the builder has the story, skip the API copy (it can repeat the mobile version).
    const html = process.env.BUILDER_ONLY && built.trim() ? built : p.content.rendered + "\n" + built;
    let md = td.turndown(html)
      .replace(/^.*(Posted on Tripadvisor|Verified by Trustindex|Based on \d+ reviews).*$/gim, "")
      .replace(/\n{3,}/g, "\n\n").trim();
    if (DOWNLOAD) {
      let i = 1;
      for (const m of [...md.matchAll(/\]\((https?:\/\/[^)\s"]+\/wp-content\/uploads\/[^)\s"]+)/g)]) {
        md = md.replace(m[1], await saveImage(m[1], p.slug, i++));
      }
    }
    const title = decode(p.title.rendered);
    const lang = isFrench(title) ? "fr" : "en";
    const fm = [
      "---",
      `title: ${yaml(title)}`,
      `date: ${p.date.slice(0, 10)}`,
      `categories: ${yaml((p.categories || []).map((c) => cats[c]).filter((c) => c && c !== "Uncategorized"))}`,
      image ? `image: ${yaml(image)}` : null,
      image ? `imageAlt: ${yaml(imageAlt || title)}` : null,
      `excerpt: ${yaml(decode(p.excerpt.rendered).slice(0, 220))}`,
      lang === "fr" ? "lang: fr" : null,
      `wordpressId: ${p.id}`,
      "---", "",
    ].filter((l) => l !== null).join("\n");
    await fs.writeFile(file, fm + md + "\n");
    console.log(`wrote ${p.slug}`);
  }
  if (!ONLY) await fs.writeFile("src/_redirects", redirects.join("\n") + "\n");
  console.log("Wrote src/_redirects. Review the new posts, then commit.");
}
main().catch((e) => { console.error(e); process.exit(1); });
