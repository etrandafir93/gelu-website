// French translations of the blog posts: src/blog/fr/<slug>.md -> /fr/<slug>/
export default {
  layout: "layouts/post.njk",
  tags: ["posts"],
  lang: "fr",
  permalink: (data) => data.draft ? false : `/fr/${data.page.fileSlug}/`,
};
