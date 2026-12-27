// Helpers for search/social metadata, shared by the blog directory data files.

// First readable paragraph of a Markdown post, with images, links and markup stripped.
function firstParagraph(raw) {
  let s = String(raw || "").replace(/\r\n/g, "\n").replace(/^---[\s\S]*?\n---\n/, "");
  const paras = s.split(/\n{2,}/).map((p) => p
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/^IMG .*$/gm, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/^\s*(#{1,6}|>|[-*]) +/gm, "")
    .replace(/[*_`]+/g, "")
    .replace(/\s+/g, " ")
    .trim());
  return paras.find((p) => p.length >= 60 && !/^https?:/.test(p)) || paras.find((p) => p.length >= 25) || "";
}

// Trim to about 155 characters on a word boundary.
function clip(text, max = 155) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return cut.replace(/[\s,;:.–—-]+\S*$/, "").replace(/[\s,;:–—-]+$/, "") + "…";
}

// Meta description for a post: its own, else the excerpt, else the first paragraph.
export function postDescription(data) {
  if (data.description) return data.description;
  let ex = String(data.excerpt || "").replace(/\s+/g, " ").trim();
  if (!/\p{L}{3}/u.test(ex)) ex = "";
  const para = clip(firstParagraph(data.page && data.page.rawInput));
  if (ex.length >= 70) return clip(ex);
  return (para.length > ex.length ? para : clip(ex)) || data.title;
}
