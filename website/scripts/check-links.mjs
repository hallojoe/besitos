import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { load } from "cheerio";

const root = fileURLToPath(new URL("../dist/", import.meta.url));
const base = new URL("https://hallojoe.github.io/besitos/");
const files = readdirSync(root, { recursive: true }).filter((file) =>
  file.endsWith(".html"),
);
const pages = new Map(
  files.map((file) => [
    join(root, file),
    load(readFileSync(join(root, file), "utf8")),
  ]),
);
const failures = [];
for (const [file, $] of pages) {
  const page = new URL(relative(root, file), base);
  for (const element of $("[href], [src]").toArray()) {
    const link = $(element).attr("href") ?? $(element).attr("src");
    const target = new URL(link, page);
    if (target.origin !== base.origin) continue;
    const path = decodeURIComponent(target.pathname);
    const location = join(
      root,
      path.slice(base.pathname.length),
      path.endsWith("/") ? "index.html" : "",
    );
    const id = decodeURIComponent(target.hash.slice(1));
    if (
      !path.startsWith(base.pathname) ||
      !existsSync(location) ||
      (id &&
        !pages
          .get(location)?.("[id]")
          .toArray()
          .some((node) => node.attribs.id === id))
    ) {
      failures.push(relative(root, file) + " → " + link);
    }
  }
}
if (failures.length)
  throw new Error("Broken site links:\n" + failures.join("\n"));
console.log("Checked links and fragments in " + pages.size + " pages.");
