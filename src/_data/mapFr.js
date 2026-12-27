// The French version of map.json: same places, French texts, links pointing at the /fr/ pages.
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const map = JSON.parse(fs.readFileSync("src/_data/map.json", "utf8"));
const dict = JSON.parse(fs.readFileSync("src/_data/i18n/map-strings.json", "utf8"));
const altMap = JSON.parse(fs.readFileSync("src/_data/altUrls.json", "utf8"));
const tr = (s) => (typeof s === "string" && dict[s] !== undefined ? dict[s] : s);
const legacy = new Set(Object.values(altMap)); // French posts that kept their old /blog/ address
const href = (h) => {
  if (!h || !h.startsWith("/") || h.startsWith("/fr/") || h.startsWith("/assets/")) return h;
  if (legacy.has(h)) return h;
  return altMap[h] || "/fr" + h;
};
const links = (arr) => {
  const seen = new Set();
  return (arr || []).map((l) => ({ ...l, href: href(l.href), label: tr(l.label) })).filter((l) => !seen.has(l.href) && seen.add(l.href));
};
export default {
  ...map,
  regions: map.regions.map((r) => ({ ...r, name: tr(r.name), text: tr(r.text), alt: tr(r.alt), lines: (r.lines || []).map(tr), intro: (r.intro || []).map(tr) })),
  pins: map.pins.map((p) => ({
    ...p, name: tr(p.name), region: tr(p.region), kindLabel: tr(p.kindLabel), alt: tr(p.alt), text: tr(p.text),
    tripLinks: (p.tripLinks || []).map((l) => ({ ...l, href: href(l.href), label: tr(l.label) })), links: links(p.links),
  })),
  cities: map.cities.map((c) => ({ ...c, name: tr(c.name) })),
  routeInfo: Object.fromEntries(Object.entries(map.routeInfo || {}).map(([k, v]) => [k, { ...v, href: href(v.href), label: tr(v.label) }])),
};
