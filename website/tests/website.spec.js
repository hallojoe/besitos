import { expect, test } from "@playwright/test";

test("the fixed view supports queue inspection and playback", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("./");
  await expect(page.getByText("Simulation live")).toBeVisible();
  for (const [name, task] of [
    ["Email", "Deliver a receipt"],
    ["Media", "Resize an image"],
    ["Events", "Dispatch a webhook"],
    ["Reports", "Build a report"],
  ]) {
    const queue = page.getByRole("button", { name, exact: true });
    await queue.click();
    await expect(queue).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#queue-detail")).toContainText(task);
  }
  const email = page.getByRole("button", { name: "Email", exact: true });
  const initial = await email.boundingBox();
  const stage = await page.locator("#stage").boundingBox();
  const x = stage.x + stage.width / 2;
  const y = stage.y + stage.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 65, y + 30, { steps: 5 });
  await page.mouse.up();
  expect(await email.boundingBox()).toEqual(initial);
  await expect(page.locator("canvas")).toHaveCSS("touch-action", "auto");
  await page.getByRole("button", { name: "Pause simulation" }).click();
  await expect(page.getByText("Simulation paused")).toBeVisible();
  await page.getByRole("button", { name: "Play simulation" }).click();
  await expect(page.getByText("Simulation live")).toBeVisible();
});

test("mobile visitors can inspect a paused queue and find a guide", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await expect(page.getByText("Simulation paused")).toBeVisible();
  await page.getByRole("button", { name: "Email", exact: true }).click();
  await expect(page.locator("#queue-detail")).toContainText(
    "Deliver a receipt",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("link", { name: "Read the docs" }).click();
  const search = page.getByRole("searchbox");
  await search.fill("nonsense");
  await expect(page.getByRole("status")).toHaveText(
    "No guides match your search.",
  );
  await search.fill("library");
  await page.getByRole("link", { name: "Use the library" }).click();
  await expect(
    page.getByRole("heading", { name: "Use the library", exact: true }),
  ).toBeVisible();
  await page.getByText("On this page", { exact: true }).click();
  await page
    .getByRole("link", { name: "Commands and payloads", exact: true })
    .click();
  await expect(page).toHaveURL(/#commands-and-payloads$/);
});

test("visitors without WebGL can view the diagram and open the demo guide", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === "webgl2" ? null : original.call(this, type, ...args);
    };
  });
  await page.goto("./");
  await expect(page.getByText("Queue diagram", { exact: true })).toBeVisible();
  const poster = page.getByRole("img", { name: /Four queues/ });
  await expect(poster).toBeVisible();
  expect(await poster.evaluate((image) => image.naturalWidth)).toBeGreaterThan(
    0,
  );
  await page.getByRole("link", { name: "Run the demo" }).click();
  await expect(
    page.getByRole("heading", { name: "Run Besitos", exact: true }),
  ).toBeVisible();
});
