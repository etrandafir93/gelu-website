// Eleventy builds the site into plain HTML/CSS/JS in _site/.
// No front-end framework: the interactive bits live in src/assets/js/site.js.
import { HtmlBasePlugin } from "@11ty/eleventy";
import fs from "node:fs";

export default function (eleventyConfig) {
  // Prefixes links and images when the site lives in a subfolder (--pathprefix).
  eleventyConfig.addPlugin(HtmlBasePlugin);
  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });


  // Structured data (JSON-LD) for search engines and AI agents: organisation on the home pages,
  // breadcrumbs everywhere, Article for posts, TouristTrip for the tour pages.
  eleventyConfig.addShortcode("schemaLd", function () {
    const d = this.ctx || {};
    const site = d.site || {};
    const url = (p) => site.url + p;
    const lang = d.lang || "en";
    const pageUrl = this.page.url;
    if (pageUrl === "/404.html") return "";
    const isHome = pageUrl === "/" || pageUrl === "/fr/";
    const fr = lang === "fr";
    const abs = (p) => (p ? (/^https?:/.test(p) ? p : url(p)) : undefined);
    const org = { "@type": "TravelAgency", "@id": url("/#organization"), name: site.name, url: url("/"),
      logo: url("/assets/img/logo.png"), image: url("/assets/img/hero-transfagarasan-group.jpg"),
      telephone: site.phone, email: site.email, areaServed: "Romania",
      description: fr ? "Circuits privés en Roumanie (Transylvanie, Maramureș, Bucovine), conçus et guidés par Gelu Trandafir, guide agréé et ancien journaliste."
        : "Private tours of Romania (Transylvania, Maramureș, Bukovina), planned and guided by Gelu Trandafir, a licensed guide and former journalist.",
      founder: { "@type": "Person", name: "Gelu Trandafir", jobTitle: fr ? "Guide agréé" : "Licensed tour guide" },
      sameAs: [site.facebook, site.instagram, site.youtube, site.tripadvisor].filter(Boolean) };
    const graph = [];
    if (isHome) {
      graph.push(org, { "@type": "WebSite", "@id": url("/#website"), url: url("/"), name: site.name, inLanguage: ["en", "fr"], publisher: { "@id": url("/#organization") } });
    }
    const home = { name: fr ? "Accueil" : "Home", item: url(fr ? "/fr/" : "/") };
    const crumbs = [home];
    const isPost = (d.tags || []).includes("posts");
    const isTour = /^(\/fr)?\/(offer-|14-days)/.test(pageUrl);
    if (isPost) crumbs.push({ name: fr ? "Carnet" : "Blog", item: url(fr ? "/fr/blog/" : "/blog/") });
    if (!isHome) crumbs.push({ name: d.title, item: url(pageUrl) });
    if (!isHome) graph.push({ "@type": "BreadcrumbList", itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: c.item })) });
    const author = { "@type": "Person", name: "Gelu Trandafir", url: url(fr ? "/fr/who-we-are/" : "/who-we-are/") };
    if (isPost) {
      const when = d.page.date ? new Date(d.page.date).toISOString() : undefined;
      graph.push({ "@type": "BlogPosting", "@id": url(pageUrl) + "#article", headline: d.title, description: d.description,
        image: abs(d.image), datePublished: when, dateModified: when, inLanguage: lang, mainEntityOfPage: url(pageUrl),
        author, publisher: { "@type": "TravelAgency", name: site.name, logo: { "@type": "ImageObject", url: url("/assets/img/logo.png") } },
        keywords: (d.categories || []).join(", ") || undefined });
    } else if (isTour) {
      graph.push({ "@type": "TouristTrip", "@id": url(pageUrl) + "#trip", name: d.title, description: d.description, url: url(pageUrl),
        image: abs(d.ogImage), inLanguage: lang, provider: { "@type": "TravelAgency", name: site.name, url: url("/") }, touristType: fr ? "Circuit privé" : "Private tour" });
    } else if (!isHome) {
      graph.push({ "@type": "WebPage", "@id": url(pageUrl) + "#webpage", url: url(pageUrl), name: d.title, description: d.description, inLanguage: lang, isPartOf: { "@type": "WebSite", name: site.name, url: url("/") } });
    }
    return `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c")}</script>`;
  });

  const isLive = (p) => !p.data.draft;
  const byDate = (a, b) => b.date - a.date;
  eleventyConfig.addCollection("postsEn", (api) =>
    api.getFilteredByGlob("src/blog/*.md").filter((p) => isLive(p) && (p.data.lang || "en") === "en").sort(byDate));
  eleventyConfig.addCollection("postsFr", (api) =>
    [...api.getFilteredByGlob("src/blog/*.md"), ...api.getFilteredByGlob("src/blog/fr/*.md")].filter((p) => isLive(p) && p.data.lang === "fr").sort(byDate));

  // --- Languages: English lives at /, French under /fr/ ---
  // A few French posts predate the translation and keep their old address; altUrls.json maps English -> French for those.
  const altMap = JSON.parse(fs.readFileSync("src/_data/altUrls.json", "utf8"));
  const altBack = Object.fromEntries(Object.entries(altMap).map(([en, fr]) => [fr, en]));
  eleventyConfig.addFilter("altUrl", (url, lang) => {
    if (url === "/404.html") return "";
    if (lang === "fr") return altBack[url] || (url.startsWith("/fr/") ? url.slice(3) : "");
    return altMap[url] || "/fr" + url;
  });
  const catFr = {
    "History and Religion": "Histoire et religion", "Wooden Churches": "Églises en bois", "Fortified churches": "Églises fortifiées",
    "Citadels": "Citadelles", "Stories": "Récits", "Castles": "Châteaux", "Moldova": "Moldavie", "Painted churches": "Églises peintes",
    "People": "Gens", "Communism": "Communisme", "Hiking": "Randonnée", "Jewish heritage": "Patrimoine juif",
    "Danube Delta": "Delta du Danube", "Magical Places": "Lieux magiques",
  };
  // category labels in the reader's language (the stored values stay English so filters and slugs are shared)
  eleventyConfig.addFilter("tcat", (cats, lang) => (cats || []).map((c) => (lang === "fr" && catFr[c]) || c));

  const slug = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  eleventyConfig.addFilter("head", (arr, n) => (arr || []).slice(0, n));
  eleventyConfig.addFilter("skipFirst", (arr) => (arr || []).slice(1));
  eleventyConfig.addFilter("withTag", (items, tag) => tag === "all" ? items : items.filter((s) => s.tags.includes(tag)));
  // url -> { t: title, i: image } for the map's story cards
  eleventyConfig.addFilter("postIndex", (posts) => (posts || []).reduce((acc, p) => {
    acc[p.url] = { t: p.data.title, i: p.data.image || "" };
    return acc;
  }, {}));
  eleventyConfig.addFilter("catSlug", slug);
  eleventyConfig.addFilter("slugList", (cats) => (cats || []).map(slug).join(" "));
  eleventyConfig.addFilter("allCategories", (posts) => {
    const count = {};
    posts.forEach((p) => (p.data.categories || []).forEach((c) => { count[c] = (count[c] || 0) + 1; }));
    return Object.keys(count).sort((a, b) => count[b] - count[a]);
  });
  // the newest post overall plus the newest post of every category (posts arrive newest first)
  eleventyConfig.addFilter("featuredCandidates", (posts) => {
    const out = new Set(posts.slice(0, 1));
    const seen = new Set();
    posts.forEach((p) => (p.data.categories || []).forEach((c) => { if (!seen.has(c)) { seen.add(c); out.add(p); } }));
    return posts.filter((p) => out.has(p));
  });
  eleventyConfig.addFilter("related", (posts, url, cats = []) =>
    posts.filter((p) => p.url !== url).map((p) => ({ p, score: (p.data.categories || []).filter((c) => cats.includes(c)).length }))
      .sort((a, b) => b.score - a.score || b.p.date - a.p.date).map((x) => x.p));
  eleventyConfig.addFilter("isoDate", (d) => new Date(d).toISOString().slice(0, 10));
  eleventyConfig.addFilter("readableDate", (d, lang) =>
    new Date(d).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric" }));
  eleventyConfig.addFilter("readingTime", (html) => Math.max(1, Math.round(String(html).replace(/<[^>]+>/g, " ").split(/\s+/).length / 220)));

  // In posts, an image on its own line with a "title" becomes a photo with a caption.
  eleventyConfig.addTransform("figures", function (content) {
    if (!this.page.inputPath.includes("/blog/") || !this.page.outputPath?.endsWith(".html")) return content;
    return content.replace(/<p><img src="([^"]+)" alt="([^"]*)" title="([^"]*)"><\/p>/g,
      '<figure><img src="$1" alt="$2" loading="lazy"><figcaption>$3</figcaption></figure>');
  });

  return {
    dir: { input: "src", includes: "_includes", data: "_data", output: "_site" },
    markdownTemplateEngine: false, // posts are plain Markdown
    htmlTemplateEngine: "njk",
  };
}
