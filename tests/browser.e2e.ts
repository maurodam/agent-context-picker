import { test, expect, chromium } from "@playwright/test";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
test("persistent extension workflow", async ({ browserName }, info) => {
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
    args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
  });
  try {
    const worker =
      ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
    const page = ctx.pages()[0] || (await ctx.newPage());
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
    const panel = await ctx.newPage();
    panel.on("pageerror", (e) => console.log(e.message));
    await panel.setViewportSize({ width: 370, height: 820 });
    await panel.goto(
      "chrome-extension://" +
        new URL(worker.url()).host +
        "/sidepanel.html?tab=" +
        tab,
    );
    const button = (name: string) =>
      panel.getByRole("button", { name, exact: true });
    await expect(button("Smart")).toHaveAttribute("aria-pressed", "true");
    await button("Pick").click();
    await expect(button("Stop")).toBeVisible();
    await page.bringToFront();
    await page.locator("#edit").hover();
    await expect(page.locator("html > div")).toBeAttached();
    await page.locator("#edit").click();
    await expect(page.locator("#edit")).toBeVisible();
    await panel.bringToFront();
    await expect(panel.getByLabel("Context preview")).toHaveCount(0);
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
    const copyContext = async () => {
      await panel.evaluate(() => navigator.clipboard.writeText(""));
      await button("Copy Context").click();
      await expect
        .poll(() => panel.evaluate(() => navigator.clipboard.readText()))
        .not.toBe("");
      await expect(panel.getByText("Copied", { exact: true })).toBeVisible();
      return panel.evaluate(() => navigator.clipboard.readText());
    };
    const single = await copyContext();
    expect(single).toContain("## Selected element 1");
    expect(single).toContain("order-card");
    expect(single).not.toContain("onclick");
    expect(single).not.toContain("Computed styles");
    await button("Balanced").click();
    const balanced = await copyContext();
    expect(balanced).toContain("Computed styles");
    await button("Full").click();
    const full = await copyContext();
    expect(full).toContain("### Computed styles");
    expect(single.length).toBeLessThan(balanced.length);
    expect(balanced.length).toBeLessThan(full.length);
    console.log(
      "Estimated tokens for Smart, Balanced, Full:",
      [single, balanced, full].map((x) => Math.ceil(x.length / 4)),
    );
    await button("Smart").click();
    await panel.evaluate(async () => {
      await Promise.all(
        document.getAnimations().map((a) => a.finished.catch(() => {})),
      );
    });
    await panel.screenshot({ path: info.outputPath("panel.png") });
    await button("Pick").click();
    await expect(button("Stop")).toBeVisible();
    await page.bringToFront();
    await page.locator("span").click({ modifiers: ["Shift"] });
    await page.locator("form input").click();
    await panel.bringToFront();
    await expect(panel.locator("article")).toHaveCount(3);
    const multiple = await copyContext();
    expect(multiple).toContain("Selected element 3");
    expect(multiple).not.toContain("private");
    await button("Context options").click();
    await panel.getByLabel("XPath").check();
    await panel.getByLabel("Export format").selectOption("JSON");
    const instructions = panel.getByLabel("Instructions", { exact: false });
    await instructions.fill("Update layout");
    const result = JSON.parse(await copyContext());
    expect(result.instructions).toBe("Update layout");
    expect(result.elements[0].XPath).toContain("button");
    await button("Balanced").click();
    await button("Settings").click();
    await panel.getByLabel("Theme").selectOption("Dark");
    await panel.reload();
    await expect(button("Balanced")).toHaveAttribute("aria-pressed", "true");
    await button("Settings").click();
    await expect(panel.getByLabel("Theme")).toHaveValue("Dark");
    await button("Settings").click();
    await button("Context options").click();
    await expect(panel.getByLabel("Export format")).toHaveValue("JSON");
    await expect(instructions).toHaveValue("Update layout");
    await button("Clear selections").click();
    await expect(button("Copy Context")).toBeDisabled();
    await button("Pick").click();
    await expect(button("Stop")).toBeVisible();
    await page.bringToFront();
    await page.locator("#edit").hover();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Enter");
    await panel.bringToFront();
    expect(await copyContext()).toContain("<article>");
    await button("Pick").click();
    await expect(button("Stop")).toBeVisible();
    await page.bringToFront();
    await page.keyboard.press("Escape");
    await panel.bringToFront();
    await expect(button("Pick")).toBeVisible();
  } finally {
    await ctx.close();
  }
});
