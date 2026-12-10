// Every Markdown file in src/blog becomes a blog post.
// URL: /blog/<file-name>/ — the file name is the slug.
export default {
  layout: "layouts/post.njk",
  tags: ["posts"],
  lang: "en",
  permalink: (data) => data.draft ? false : `/blog/${data.page.fileSlug}/`,
};
