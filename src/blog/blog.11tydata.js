// Every Markdown file in src/blog becomes a blog post.
// URL: /<file-name>/ (same as the old WordPress addresses) — the file name is the slug.
export default {
  layout: "layouts/post.njk",
  tags: ["posts"],
  lang: "en",
  permalink: (data) => data.draft ? false : `/${data.page.fileSlug}/`,
};
