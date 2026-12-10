import { posix } from "node:path";
import MarkdownIt from "markdown-it";
import anchor from "markdown-it-anchor";
import { docs, repo } from "./site.js";

const sources = import.meta.glob("../../../.github/docs/*.md", {
  eager: true,
  import: "default",
  query: "?raw",
});
const groups = {
  "Getting started": ["quickstart", "library", "configuration"],
  "Queues and handlers": [
    "handler-catalogue",
    "idempotent-handlers",
    "batch-insertion",
    "groups-and-email",
    "protected-email",
  ],
  "Storage and operations": [
    "storage",
    "azure-storage",
    "provider-extensions",
    "benchmark-console",
  ],
  Verification: [
    "verification",
    "batch-measurements",
    "azure-storage-measurements",
    "idempotency-measurements",
  ],
  "Project reference": [
    "architecture",
    "package-publishing",
    "refactoring-compatibility",
    "refactoring-verification",
    "improvement-priorities",
  ],
};
const markdown = new MarkdownIt().use(anchor, {
  level: [2, 3],
  tabIndex: false,
  slugify: (text) =>
    text
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N} _-]/gu, "")
      .replace(/\s+/g, "-"),
});
const coreLink = markdown.renderer.rules.link_open;
markdown.renderer.rules.link_open = (tokens, index, options, env, self) => {
  const token = tokens[index];
  const href = token.attrGet("href");
  if (href.startsWith("../")) {
    const path = posix.normalize(posix.join(".github/docs", href));
    token.attrSet(
      "href",
      repo + (href.endsWith("/") ? "/tree/main/" : "/blob/main/") + path,
    );
  } else if (/^[\w-]+\.md(?:#|$)/.test(href)) {
    token.attrSet("href", docs + href.replace(".md", "/"));
  }
  return coreLink
    ? coreLink(tokens, index, options, env, self)
    : self.renderToken(tokens, index, options);
};

export const articles = Object.entries(sources).map(([path, raw]) => {
  const file = posix.basename(path);
  const [heading, ...lines] = raw.trim().split("\n");
  const slug = file.slice(0, -3);
  const title = heading.replace(/^# /, "");
  const tokens = markdown.parse(lines.join("\n"), {});
  const sections = tokens.flatMap((token, i) =>
    token.type === "heading_open" && token.tag === "h2"
      ? [{ label: tokens[i + 1].content, id: token.attrGet("id") }]
      : [],
  );
  return {
    slug,
    title,
    sections,
    html: markdown.renderer.render(tokens, markdown.options, {}),
  };
});
export const collections = Object.entries(groups).map(([name, slugs]) => ({
  name,
  pages: slugs.map((slug) => {
    const page = articles.find((article) => article.slug === slug);
    if (!page) throw new Error("Missing documentation source: " + slug);
    return page;
  }),
}));
const additional = articles.filter(
  (article) => !Object.values(groups).flat().includes(article.slug),
);
if (additional.length)
  collections.push({ name: "More guides", pages: additional });
