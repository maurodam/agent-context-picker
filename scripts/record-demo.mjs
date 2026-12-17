// Records docs/media/demo.webm and README screenshots against docs/demo.
// Usage: npm run build && npm run demo
import { chromium } from "@playwright/test";
import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";

const W = 1280,
  H = 800;
const out = resolve("docs/media");
const tmp = resolve("test-results/demo");
rmSync(tmp, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const ext = tmp + "/extension";
cpSync(resolve(".output/chrome-mv3"), ext, { recursive: true });
const manifest = ext + "/manifest.json";
writeFileSync(
  manifest,
  JSON.stringify({
    ...JSON.parse(readFileSync(manifest, "utf8")),
    host_permissions: ["http://127.0.0.1/*"],
  }),
);

const ctx = await chromium.launchPersistentContext("", {
  channel: "chromium",
  headless: true,
  viewport: { width: W, height: H },
  deviceScaleFactor: 1,
  recordVideo: { dir: tmp, size: { width: W, height: H } },
  args: ["--disable-extensions-except=" + ext, "--load-extension=" + ext],
});
await ctx.grantPermissions(["clipboard-read", "clipboard-write"], {
  origin: "http://127.0.0.1",
});
const worker =
  ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
const page = ctx.pages()[0] || (await ctx.newPage());

// Headless video has no pointer: draw one in the top layer, above the overlay.
await page.addInitScript(() => {
  const cursor = document.createElement("div");
  cursor.setAttribute("popover", "manual");
  cursor.innerHTML =
    '<svg width="22" height="26" viewBox="0 0 22 26"><path d="M2 2v19l5-5 3.5 8 3-1.3L10 14.8h7z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg><i></i>';
  cursor.style.cssText =
    "position:fixed;inset:auto;left:0;top:0;margin:0;padding:0;border:0;background:none;overflow:visible;pointer-events:none;transform:translate(-100px,-100px)";
  const ring = cursor.querySelector("i");
  ring.style.cssText =
    "position:absolute;left:-14px;top:-14px;width:30px;height:30px;border-radius:50%;background:rgb(79 70 229/.35);transform:scale(0);opacity:0";
  addEventListener(
    "pointermove",
    (e) =>
      (cursor.style.transform = `translate(${e.clientX - 2}px,${e.clientY - 2}px)`),
    true,
  );
  addEventListener(
    "pointerdown",
    () =>
      ring.animate(
        [
          { transform: "scale(.3)", opacity: 1 },
          { transform: "scale(1.4)", opacity: 0 },
        ],
        { duration: 420, easing: "ease-out" },
      ),
    true,
  );
  addEventListener("DOMContentLoaded", () => {
    document.body.append(cursor);
    cursor.showPopover();
  });
});

await page.route("http://127.0.0.1/**", (r) =>
  r.fulfill({
    path: resolve("docs/demo/index.html"),
    contentType: "text/html",
  }),
);
await page.goto("http://127.0.0.1/");
const tab = await worker.evaluate(
  async () => (await chrome.tabs.query({ url: "http://127.0.0.1/*" }))[0]?.id,
);

const wait = (ms) => page.waitForTimeout(ms);
let pos = { x: W / 2, y: H / 2 };
async function glide(x, y, ms = 650) {
  const from = pos,
    frames = Math.max(1, Math.round(ms / 16));
  for (let i = 1; i <= frames; i++) {
    const t = i / frames,
      e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    await page.mouse.move(from.x + (x - from.x) * e, from.y + (y - from.y) * e);
    await wait(16);
  }
  pos = { x, y };
}
async function to(selector, dx = 0.5, dy = 0.5, ms) {
  const b = await page.locator(selector).first().boundingBox();
  await glide(b.x + b.width * dx, b.y + b.height * dy, ms);
}
async function click(modifiers) {
  if (modifiers) await page.keyboard.down(modifiers);
  await page.mouse.down();
  await wait(60);
  await page.mouse.up();
  if (modifiers) await page.keyboard.up(modifiers);
}
const type = (text) => page.keyboard.type(text, { delay: 38 });
const shot = (name) => page.screenshot({ path: out + "/" + name + ".png" });
// Bottom-right bar controls, measured from its bottom edge.
const barX = W - 16 - 6 - 18;
const copyY = H - 16 - 6 - (36 + 2) * 3 - (7 + 2) * 2 - 18;
const queueY = copyY - 38,
  pencilY = copyY - 76;

await glide(640, 420, 1);
await wait(900);
// Same as clicking the toolbar icon.
await worker.evaluate(async (id) => {
  await chrome.scripting.executeScript({
    target: { tabId: id },
    files: ["content-scripts/content.js"],
  });
  await chrome.tabs.sendMessage(id, { type: "toggle" });
}, tab);
await wait(700);

// Smooth outline while hovering around.
await to(".logo", 0.5, 0.5, 700);
await wait(350);
await to(".eyebrow", 0.5, 0.5, 600);
await wait(350);
await to(".lead", 0.3, 0.4, 600);
await wait(350);
await to(".card", 0.5, 0.6, 700);
await wait(350);
await to("#start", 0.5, 0.5, 700);
await wait(300);
await shot("hover");
await to(".hero-title", 0.35, 0.5, 700);
await wait(450);

// 1 · headline
await click();
await wait(450);
await type("Make this headline bigger with a purple-to-pink gradient");
await wait(500);
await shot("popup");
await page.keyboard.press("Enter");
await wait(900);

// 2 · primary button
await glide(barX, pencilY, 900);
await wait(250);
await click();
await wait(300);
await to("#start", 0.5, 0.5, 900);
await wait(400);
await click();
await wait(450);
await type("Round the corners and add a soft shadow on hover");
await wait(400);
await page.keyboard.press("Enter");
await wait(900);

// 3 · pricing card
await glide(barX, pencilY, 900);
await wait(250);
await click();
await wait(300);
await to(".pricing", 0.5, 0.3, 900);
await wait(500);
await click();
await wait(450);
await type("Highlight this plan with a 'Most popular' ribbon");
await wait(400);
await page.keyboard.press("Enter");
await wait(700);
await glide(760, 560, 700);
await wait(900);
await shot("badges");

// Queue panel and copy.
await glide(barX, queueY, 900);
await wait(250);
await click();
await wait(600);
const rows = [];
for (let i = 0; i < 3; i++) rows.push(H - 16 - 90 - (2 - i) * 53);
for (const y of rows) {
  await glide(W - 16 - 72 - 10 - 200, y - 40, 450);
  await wait(550);
}
await shot("queue");
await glide(barX, copyY, 800);
await wait(250);
await click();
await wait(400);
await shot("copied");
await wait(1600);

const text = await page.evaluate(() => navigator.clipboard.readText());
writeFileSync(out + "/sample-output.md", text);
const video = page.video();
await ctx.close();
cpSync(await video.path(), out + "/demo.webm");

// Settings page, without video.
const opts = await chromium.launchPersistentContext("", {
  channel: "chromium",
  headless: true,
  viewport: { width: 760, height: 640 },
  args: ["--disable-extensions-except=" + ext, "--load-extension=" + ext],
});
const sw =
  opts.serviceWorkers()[0] || (await opts.waitForEvent("serviceworker"));
const settings = await opts.newPage();
await settings.goto(
  "chrome-extension://" + new URL(sw.url()).host + "/options.html",
);
await settings.getByLabel("Selection mode").selectOption("Component");
await settings.getByRole("button", { name: "Context options" }).click();
await settings.waitForTimeout(400);
await settings.screenshot({ path: out + "/settings.png" });
await settings.getByLabel("Selection mode").selectOption("Element");
await opts.close();
console.log("Saved to", out);
