// The French version of stories.json (guest reviews, translated).
import fs from "node:fs";
const s = JSON.parse(fs.readFileSync("src/_data/stories.json", "utf8"));
const fr = JSON.parse(fs.readFileSync("src/_data/i18n/stories-fr.json", "utf8"));
const tagFr = { all: "Tous les avis", operator: "D'un confrère tour-opérateur", doors: "Des portes ouvertes", food: "Cuisine et foyers", history: "L'histoire par un témoin", care: "Aux petits soins", friend: "Comme un ami", pace: "À votre rythme", foot: "À pied" };
const tripFr = {
  "Communism & 1989": "Communisme et 1989", "4 days · Transfăgărășan": "4 jours · Transfăgărășan", "3 days · Citadels": "3 jours · Citadelles",
  "7 days · Maramureș & the Saxon Heartland": "7 jours · Maramureș rural et pays saxon", "14 days · Transylvania, Maramureș & Bukovina": "14 jours · Transylvanie, Maramureș et Bucovine",
  "6 days · One Week Full of Transylvania": "6 jours · Une semaine bien remplie en Transylvanie",
};
export default {
  ...s,
  tags: s.tags.map(([id]) => [id, tagFr[id]]),
  items: s.items.map((it, i) => ({
    ...it, ...fr[i],
    tagText: it.tags.map((t) => tagFr[t]).join(" · "),
    ...(it.trip ? { trip: "/fr" + it.trip, tripLabel: tripFr[it.tripLabel] || it.tripLabel } : {}),
  })),
};
