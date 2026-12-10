export const base = import.meta.env.BASE_URL.replace(/\/$/, "");
export const home = base + "/";
export const docs = home + "docs/";
export const repo = "https://github.com/hallojoe/besitos";

export const guides = [
  {
    title: "Quick start",
    slug: "quickstart",
    text: "Start a worker and send your first command with SQLite.",
  },
  {
    title: "Library guide",
    slug: "library",
    text: "Add durable commands, handlers, and retries to your .NET application.",
  },
  {
    title: "Storage providers",
    slug: "storage",
    text: "Learn how each provider stores, claims, and recovers work.",
  },
];

export const lanes = [
  { name: "Email", task: "Deliver a receipt", color: "#468779" },
  { name: "Media", task: "Resize an image", color: "#9775a8" },
  { name: "Events", task: "Dispatch a webhook", color: "#be7e40" },
  { name: "Reports", task: "Build a report", color: "#608da7" },
];
