// @vitest-environment jsdom
import { vi, it, expect, beforeEach } from "vitest";
import { selector, xpath } from "../lib/paths";
import { clean, protect, mask } from "../lib/privacy";
import { probe } from "../lib/framework";
import { styles, inspect } from "../lib/inspect";
import { defaults, edit, initial } from "../lib/model";
import { build } from "../lib/export";
// jsdom does not expose CSS.escape.
vi.stubGlobal("CSS", { escape: (s: string) => s.replace(/[^\w-]/g, "\\$&") });
beforeEach(() => {
  document.body.innerHTML =
    "<main><article><button>One</button><button>Two</button></article></main>";
});
const last = () => document.querySelector("button:last-child")!;
it("validates paths with duplicates and special IDs", () => {
  document.querySelectorAll("button").forEach((n) => (n.id = "a:b"));
  expect(document.querySelector(selector(last()))).toBe(last());
  last().setAttribute("data-testid", "update");
  expect(selector(last())).toContain("data-testid");
});
it("locates the same sibling by XPath", () => {
  expect(
    document.evaluate(xpath(last()), document, null, 9, null).singleNodeValue,
  ).toBe(last());
});
it("removes optional noise but keeps semantics", () => {
  const text =
    '<button aria-label="OK" data-testid="save" _ngcontent-x onclick="run()">Save<!-- note --><script>1</script></button>';
  expect(clean(text, defaults)).toBe(
    '<button aria-label="OK" data-testid="save">Save</button>',
  );
  expect(clean(text, { ...defaults, optimized: false })).toContain("onclick");
});
it("protects form values, URLs and custom attributes even in raw output", () => {
  document.body.innerHTML =
    '<textarea>secret123</textarea><input type=password value="secret123"><b data-email="secret123"></b><a href="?token=secret123"></a>';
  const warnings = new Set<string>();
  expect(protect(document.body, defaults, warnings).outerHTML).not.toContain(
    "secret123",
  );
  expect(warnings.size).toBeGreaterThan(0);
  expect(mask("Bearer ABC123")).not.toContain("ABC123");
});
it("distinguishes authored CSS and computed values", () => {
  document.body.insertAdjacentHTML(
    "beforeend",
    "<style>button {padding: 20px}</style>",
  );
  const result = styles(last());
  expect(result.computed["padding-top"]).toBe("20px");
  expect(result.rules[0]).toContain("button");
});
it("labels inferred Angular hosts and standard HTML", () => {
  expect(probe("button").name).toBe("HTML");
  document.body.innerHTML =
    '<main ng-version="19"><app-card><button></button></app-card></main>';
  expect(probe("button")).toMatchObject({ component: "app-card", depth: 1 });
});
it("finds React and Vue runtime metadata", () => {
  Object.assign(last(), { __reactFiber$x: { type: { displayName: "Edit" } } });
  expect(probe("button:last-child").component).toBe("Edit");
  Object.assign(last(), { __vueParentComponent: { type: { name: "Card" } } });
  expect(probe("button:last-child").component).toBe("Card");
});
it("orders and excludes snapshots immutably", () => {
  const items = [inspect(last(), defaults), inspect(last(), defaults)];
  const key = items[1]!.key;
  const moved = edit({ ...initial, items }, { op: "up", key });
  expect(moved.items[0]).toBe(items[1]);
  expect(edit(moved, { op: "visibility", key }).items[0]?.visible).toBe(false);
  expect(items[1]?.visible).toBe(true);
});
it("exports configured fields in all four formats", async () => {
  const x = inspect(last(), defaults);
  const p = { ...defaults, css: "None" as const };
  expect(await build([x], "Change", p)).toContain("```html");
  expect(
    JSON.parse(await build([x], "", { ...p, format: "JSON" })).elements[0],
  ).not.toHaveProperty("XPath");
  expect(await build([x], "", { ...p, format: "Plain text" })).not.toContain(
    "```",
  );
  expect(await build([x], "", { ...p, format: "Raw HTML" })).toBe(
    "<button>Two</button>",
  );
  expect(await build([{ ...x, visible: false }], "", p)).toBe("");
});
it("preserves document roots while cleaning", () => {
  expect(clean("<body><button>Save</button></body>", defaults)).toBe(
    "<body><button>Save</button></body>",
  );
});
it("keeps fenced webpage markup isolated", async () => {
  last().textContent = "```";
  expect(await build([inspect(last(), defaults)], "", defaults)).toContain(
    "````html",
  );
});
it("defaults to searchable Smart targets without computed CSS or page noise", async () => {
  const x = inspect(last(), defaults, {
    name: "Angular",
    component: "app-order",
    evidence: "Inferred from Angular markup",
  });
  x.url = "https://example.com/orders";
  x.computed = { display: "flex" };
  const text = await build([x], "Align right", defaults);
  expect(defaults.profile).toBe("Smart");
  for (const fragment of [
    "/orders",
    x.selector,
    "app-order (inferred)",
    "Two",
    "Align right",
  ])
    expect(text).toContain(fragment);
  expect(text).not.toMatch(/example.com|Viewport|Dimensions|Computed styles/);
});
it("summarizes repeated children explicitly and keeps Full intact", async () => {
  const x = inspect(last(), defaults);
  x.html =
    '<section id="orders">' +
    "<app-card>Item</app-card>".repeat(100) +
    "</section>";
  const p = { ...defaults, format: "Raw HTML" as const, optimized: false };
  const smart = await build([x], "", p);
  expect(smart).toContain('id="orders"');
  expect(smart).toContain("99 direct children omitted");
  expect(await build([x], "", { ...p, profile: "Balanced" })).toContain(
    "96 direct children omitted",
  );
  expect(await build([x], "", { ...p, profile: "Full" })).toBe(x.html);
});
it("groups spacing and skips redundant values only in Balanced", async () => {
  const x = inspect(last(), defaults);
  x.computed = {
    "padding-top": "12px",
    "padding-right": "24px",
    "padding-bottom": "12px",
    "padding-left": "24px",
    display: "flex",
    position: "static",
    "font-weight": "400",
  };
  const p = { ...defaults, format: "JSON" as const, css: "All" as const };
  const balanced = JSON.parse(
    await build([x], "", { ...p, profile: "Balanced" }),
  ).elements[0];
  expect(balanced["Computed styles"]).toEqual({
    display: "flex",
    padding: "12px 24px",
  });
  expect(balanced).toHaveProperty("Dimensions");
  const full = JSON.parse(await build([x], "", { ...p, profile: "Full" }))
    .elements[0];
  expect(full["Computed styles"]).toEqual(x.computed);
});

it("keeps a button label when summarizing a large icon", async () => {
  const x = inspect(last(), defaults);
  x.html =
    '<button><svg><path d="' +
    "M0 0 ".repeat(100) +
    '"/></svg>Save changes</button>';
  expect(await build([x], "", defaults)).toContain("Save changes");
});

it("exports each element's request in queue order", async () => {
  const a = { ...inspect(last(), defaults), note: "Make this text bigger" };
  const b = { ...inspect(last(), defaults), note: "Use a gradient color" };
  const md = await build([a, b], "", defaults);
  expect(md.indexOf("Make this text bigger")).toBeLessThan(
    md.indexOf("Use a gradient color"),
  );
  expect(md).toContain("Request: Make this text bigger");
  const full = await build([a], "", { ...defaults, profile: "Full" });
  expect(full).toContain("### Request\n\nMake this text bigger");
  const json = JSON.parse(
    await build([a], "", { ...defaults, format: "JSON" }),
  );
  expect(json.elements[0].Request).toBe("Make this text bigger");
  const noted = edit(
    { ...initial, items: [a] },
    {
      op: "note",
      key: a.key,
      value: "Changed",
    },
  );
  expect(noted.items[0]?.note).toBe("Changed");
});
