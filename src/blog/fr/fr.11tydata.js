// French translations of the blog posts: src/blog/fr/<slug>.md -> /fr/<slug>/
import { postDescription } from "../../../scripts/seo.mjs";

export default {
  layout: "layouts/post.njk",
  tags: ["posts"],
  lang: "fr",
  eleventyComputed: {
    description: (data) => postDescription(data),
    ogImage: (data) => data.ogImage || data.image || "",
  },
  permalink: (data) => data.draft ? false : `/fr/${data.page.fileSlug}/`,
};
