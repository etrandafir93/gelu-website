// The French version of videos.json (same clips, French titles and region chips).
import fs from "node:fs";
const v = JSON.parse(fs.readFileSync("src/_data/videos.json", "utf8"));
const t = JSON.parse(fs.readFileSync("src/_data/i18n/videos-strings.json", "utf8"));
const regions = { transylvania: "Transylvanie", maramures: "Maramureș", bucovina: "Bucovine et Moldavie", "danube-delta": "Delta du Danube", mountains: "Montagnes et randonnée" };
export default {
  ...v,
  regions: v.regions.map(([id, name]) => [id, regions[id] || name]),
  items: v.items.map((i) => ({ ...i, title: t[i.title] || i.title })),
};
