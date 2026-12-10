export const base = import.meta.env.BASE_URL.replace(/\/$/, "");
export const home = base + "/";
export const docs = home + "docs/";
export const repo = "https://github.com/hallojoe/besitos";

export const guides = [
  {
    title: "Quick start",
    slug: "quickstart",
    icon: "terminal",
    tone: "mint",
    action: "Run the demo",
    text: "Start a worker and send your first command with SQLite.",
  },
  {
    title: "Library guide",
    slug: "library",
    icon: "layers",
    tone: "lilac",
    action: "Use the library",
    text: "Add durable commands, handlers, and retries to your .NET application.",
  },
  {
    title: "Storage providers",
    slug: "storage",
    icon: "database",
    tone: "gold",
    action: "Explore storage",
    text: "Learn how each provider stores, claims, and recovers work.",
  },
];

export const lanes = [
  { name: "Email", task: "Deliver a receipt", color: "#75dfb1" },
  { name: "Media", task: "Resize an image", color: "#ae94ff" },
  { name: "Events", task: "Dispatch a webhook", color: "#f6bd70" },
  { name: "Reports", task: "Build a report", color: "#79bdfa" },
];
