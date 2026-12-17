import { test, expect, chromium } from "@playwright/test";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
test("floating toolbar workflow", async ({ browserName }, info) => {
  expect(browserName).toBe("chromium");
  const dir = info.outputPath("extension");
  cpSync(resolve(".output/chrome-mv3"), dir, { recursive: true });
  const manifest = dir + "/manifest.json";
  writeFileSync(
    manifest,
    JSON.stringify({
      ...JSON.parse(readFileSync(manifest, "utf8")),
      host_permissions: ["http://127.0.0.1/*"],
    }),
  );
  const ctx = await chromium.launchPersistentContext("", {
    channel: "chromium",
    executablePath: process.env.BROWSER_PATH,
    headless: true,
    viewport: { width: 1200, height: 720 },
    args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
  });
  try {
    const worker =
      ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
    const page = ctx.pages()[0] || (await ctx.newPage());
    page.on("pageerror", (e) => console.log(e.message));
    await page.route("http://127.0.0.1/**", (r) =>
      r.fulfill({
        path: resolve("tests/fixture.html"),
        contentType: "text/html",
      }),
    );
    await page.goto("http://127.0.0.1/");
    const tab = await worker.evaluate(
      async () =>
        (await chrome.tabs.query({ url: "http://127.0.0.1/*" }))[0]?.id,
    );
    expect(tab).toBeTruthy();
    // Same path as the toolbar icon: inject on demand, then toggle.
    const toggle = () =>
      worker.evaluate(async (id) => {
        try {
          await chrome.tabs.sendMessage(id!, { type: "ping" });
        } catch {
          await chrome.scripting.executeScript({
            target: { tabId: id! },
            files: ["content-scripts/content.js"],
          });
        }
        await chrome.tabs.sendMessage(id!, { type: "toggle" });
      }, tab);
    const stored = () =>
      worker.evaluate(
        async (id) =>
          (await chrome.storage.session.get("tab-" + id))["tab-" + id] as {
            items: { tag: string; note?: string }[];
          },
        tab,
      );
    await toggle();
    await expect(page.locator("html > div")).toBeAttached();
    await page.locator("#edit").hover();
    await page.locator("#edit").click();
    // The page handler must not run while picking.
    await expect(page.locator("#edit")).toBeVisible();
    await page.keyboard.type("Make this text bigger with a gradient");
    await page.screenshot({ path: info.outputPath("popup.png") });
    await page.keyboard.press("Enter");
    await expect
      .poll(async () => (await stored())?.items.map((x) => x.note))
      .toEqual(["Make this text bigger with a gradient"]);
    // Element mode stops after one request: page clicks work again.
    await page.locator("span").click();
    expect((await stored()).items).toHaveLength(1);
    // Controls of the bottom-right bar, from its bottom edge.
    const x = 1200 - 16 - 6 - 18;
    const copyY = 720 - 16 - 6 - (36 + 2) * 3 - (7 + 2) * 2 - 18;
    const pencilY = copyY - (36 + 2) * 2;
    // Shift + click keeps picking; Escape cancels a popup.
    await page.mouse.click(x, pencilY);
    await page.locator("span").click({ modifiers: ["Shift"] });
    await page.keyboard.type("Align right");
    await page.keyboard.press("Enter");
    await page.locator("form input").click();
    await page.keyboard.press("Escape");
    await page.locator("form textarea").click({ modifiers: ["Shift"] });
    await page.keyboard.type("Rounded corners");
    await page.keyboard.press("Enter");
    await expect
      .poll(async () => (await stored()).items.map((x) => x.note))
      .toEqual([
        "Make this text bigger with a gradient",
        "Align right",
        "Rounded corners",
      ]);
    await page.mouse.move(10, 10);
    await page.screenshot({ path: info.outputPath("toolbar.png") });
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"], {
      origin: "http://127.0.0.1",
    });
    await page.mouse.click(x, copyY);
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toContain("Selected element 3");
    const text = await page.evaluate(() => navigator.clipboard.readText());
    for (const note of [
      "Make this text bigger with a gradient",
      "Align right",
      "Rounded corners",
    ])
      expect(text).toContain(note);
    expect(text).toContain("order-card");
    expect(text).not.toContain("private");
    await page.waitForTimeout(250);
    await page.screenshot({ path: info.outputPath("copied.png") });
    await page.mouse.click(x, copyY - 38);
    await page.waitForTimeout(250);
    await page.screenshot({ path: info.outputPath("queue.png") });
    await page.keyboard.press("Escape");
    await toggle();
    await expect(page.locator("html > div")).not.toBeAttached();
  } finally {
    await ctx.close();
  }
});
