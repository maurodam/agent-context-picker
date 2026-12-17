import { selector, xpath } from "./paths";
import { protect, mask } from "./privacy";
import type { Framework, Prefs, Snapshot } from "./model";
export const relevant =
  /^(display|position|top|left|right|bottom|inset|z-index|box-sizing|box-shadow|float|transform|flex|grid|align|justify|gap|row-gap|column-gap|padding|margin|font|text|line-height|letter-spacing|white-space|color|background-color|border|width|height|min|max|overflow|visibility|opacity|object-fit|cursor)(-|$)/;
export function styles(el: Element) {
  const style = getComputedStyle(el),
    computed: Record<string, string> = {},
    rules: string[] = [];
  let blocked = 0;
  for (let i = 0; i < style.length; i++) {
    const k = style.item(i);
    computed[k] = style.getPropertyValue(k);
  }
  function visit(list: CSSRuleList) {
    for (const rule of Array.from(list)) {
      try {
        if (rule instanceof CSSStyleRule) {
          if (el.matches(rule.selectorText)) rules.push(rule.cssText);
        } else if (
          rule instanceof CSSMediaRule &&
          !matchMedia(rule.conditionText).matches
        )
          continue;
        else if (
          rule instanceof CSSSupportsRule &&
          !CSS.supports(rule.conditionText)
        )
          continue;
        else if (rule instanceof CSSImportRule && rule.styleSheet)
          visit(rule.styleSheet.cssRules);
        else if ("cssRules" in rule) visit((rule as CSSGroupingRule).cssRules);
      } catch {
        blocked++;
      }
    }
  }
  for (const sheet of [
    ...document.styleSheets,
    ...(document.adoptedStyleSheets ?? []),
  ]) {
    try {
      if (
        !sheet.disabled &&
        (!sheet.media?.mediaText || matchMedia(sheet.media.mediaText).matches)
      )
        visit(sheet.cssRules);
    } catch {
      blocked++;
    }
  }
  return { computed, rules, blocked };
}
export function inspect(
  el: Element,
  p: Prefs,
  framework?: Framework,
): Snapshot {
  const warnings = new Set<string>();
  let root = el.parentElement || el;
  if (root !== el && root.getElementsByTagName("*").length > 15000) {
    root = el;
    warnings.add("Parent exceeds 15,000 nodes. Parent HTML unavailable.");
  }
  if (root.getElementsByTagName("*").length > 15000)
    throw Error(
      "Selection with parent exceeds 15,000 nodes. Pick a smaller region.",
    );
  const parent = protect(root, p, warnings);
  const safe =
    root === el ? parent : parent.children[[...root.children].indexOf(el)];
  if (!safe) throw Error("Protected element cannot be captured.");
  const hierarchy: string[] = [];
  for (let n = el.parentElement; n; n = n.parentElement)
    hierarchy.unshift(n.localName);
  const url = new URL(location.href);
  if (url.search || url.hash || url.username || url.password)
    warnings.add("URL credentials, query and fragment excluded.");
  if (
    el.matches("input[type=password]") ||
    el.querySelector("input[type=password]")
  )
    warnings.add("Password field detected. Form values excluded.");
  const { x, y, top, right, bottom, left, width, height } =
    el.getBoundingClientRect();
  const item: Snapshot = {
    key: crypto.getRandomValues(new Uint32Array(4)).join("-"),
    visible: true,
    tag: el.localName,
    id: safe.id,
    classes: [...safe.classList],
    attributes: Object.fromEntries(
      [...safe.attributes]
        .filter((a) => a.name !== "data-cp-hidden")
        .map((a) => [a.name, a.value]),
    ),
    html: safe.outerHTML,
    inner: safe.innerHTML,
    text: el.closest("textarea,[contenteditable],script,style")
      ? ""
      : (el as HTMLElement).innerText || "",
    parent: root === el ? "" : parent.outerHTML,
    hierarchy,
    selector: selector(el, p.sensitive),
    xpath: xpath(el),
    rect: { x, y, top, right, bottom, left, width, height },
    url: url.origin + url.pathname,
    title: document.title,
    viewport: innerWidth + " × " + innerHeight,
    ...styles(el),
    framework,
    warnings: [],
  };
  if (el.querySelector("textarea,[contenteditable]")) item.text = "";
  const data = JSON.stringify(item, (k, v) => {
    if (typeof v !== "string") return v;
    const filtered = /^--.*(token|session|secret|password|api-key)/i.test(k)
      ? "[redacted]"
      : mask(v);
    if (filtered !== v) warnings.add("Possible secrets redacted.");
    return filtered;
  });
  if (data.length > 3000000)
    throw Error(
      "Snapshot exceeds 3 million characters. Select a smaller container.",
    );
  return { ...JSON.parse(data), warnings: [...warnings] };
}
