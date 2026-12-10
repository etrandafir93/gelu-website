// Every Markdown file in src/blog becomes a blog post.
// URL: /blog/<file-name>/ — the file name is the slug.
export default {
  layout: "layouts/post.njk",
  tags: ["posts"],
  lang: "en",
  // Posts imported from WordPress lived at /<file-name>/ on the old site.
  eleventyComputed: {
    oldPath: (data) => data.oldPath || (data.wordpressId ? `/${data.page.fileSlug}/` : ""),
  },
  permalink: (data) => data.draft ? false : `/blog/${data.page.fileSlug}/`,
};
