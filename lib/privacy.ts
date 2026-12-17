import { summarize } from "./compact";
import type { Prefs } from "./model";
const secret =
  /password|passwd|secret|session|token|authorization|api[-_]?key|cookie|csrf|nonce|credential/i;
export function mask(value: string) {
  return value
    .replace(
      /\bBearer\s+[^\s"'<>]+|\beyJ[\w-]+\.[\w-]+\.[\w-]+|\bsk-[\w-]{12,}/gi,
      "[redacted]",
    )
    .replace(
      /((?:password|passwd|secret|session(?:id)?|\b[\w-]*token|api[-_]?key|authorization|cookie)\b["']?\s*[:=]\s*["']?)[^\s&"'<>;,]+/gi,
      "$1[redacted]",
    );
}
export function protect(root: Element, p: Prefs, warnings: Set<string>) {
  const doc = document.implementation.createHTMLDocument("");
  const copy = doc.importNode(root, true);
  const source = [root, ...root.querySelectorAll("*")];
  const custom = p.sensitive
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean);
  const warn = () =>
    warnings.add("Potentially sensitive data removed. Review before sharing.");
  const nodes = [copy, ...copy.querySelectorAll("*")];
  nodes.forEach((el, i) => {
    const original = source[i]!;
    el.removeAttribute("data-cp-hidden");
    if (
      original instanceof HTMLElement &&
      (original.hidden ||
        getComputedStyle(original).display === "none" ||
        getComputedStyle(original).visibility === "hidden")
    )
      el.setAttribute("data-cp-hidden", "");
    for (const { name, value } of [...el.attributes]) {
      if (
        /^(href|src|action|poster)$/i.test(name) &&
        /^(?:https?:)?\/\/[^/]*@/i.test(value)
      ) {
        el.removeAttribute(name);
        warn();
        continue;
      }
      if (
        secret.test(name) ||
        custom.includes(name.toLowerCase()) ||
        /^(value|checked|selected|srcdoc|formaction)$/i.test(name) ||
        (name === "content" && secret.test(el.getAttribute("name") || ""))
      ) {
        el.removeAttribute(name);
        warn();
      } else if (mask(value) !== value) {
        el.setAttribute(name, mask(value));
        warn();
      }
    }
    if (
      el.matches("textarea, [contenteditable]:not([contenteditable=false])") ||
      original.closest("[contenteditable]:not([contenteditable=false])") ||
      (el.matches("script,style") &&
        mask(el.textContent || "") !== el.textContent)
    ) {
      el.textContent = "";
      warn();
    }
    if (el instanceof HTMLTemplateElement && el.content.hasChildNodes()) {
      el.content.replaceChildren();
      warnings.add("Inert template contents omitted for privacy.");
    }
  });
  const walker = doc.createTreeWalker(
    copy,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_COMMENT,
  );
  while (walker.nextNode()) {
    const n = walker.currentNode,
      v = n.nodeValue || "";
    if (mask(v) !== v) {
      n.nodeValue = mask(v);
      warn();
    }
  }
  return copy;
}
export function clean(
  html: string,
  p: Prefs,
  profile: Prefs["profile"] = "Full",
) {
  const template = document.createElement("template");
  // Fragment parsing would otherwise discard the document wrappers.
  const documentRoot = /^<(html|head|body)\b/i.test(html);
  template.innerHTML = documentRoot
    ? html.replace(/<(\/?)(html|head|body)(?=[\s>])/gi, "<$1cp-wrapper-$2")
    : html;
  const root = template.content,
    c = p.cleaning;
  for (const el of root.querySelectorAll("*")) {
    const hidden = el.hasAttribute("data-cp-hidden");
    el.removeAttribute("data-cp-hidden");
    if (!p.optimized) continue;
    if (
      (c.hidden && (hidden || el.hasAttribute("hidden"))) ||
      (c.scripts && el.localName === "script")
    ) {
      el.remove();
      continue;
    }
    if (c.svg && el.localName === "svg" && el.innerHTML.length > 1000)
      el.replaceChildren();
    for (const { name, value } of [...el.attributes]) {
      if (
        (c.events && /^on/i.test(name)) ||
        (c.framework && /^(_ng|ng-|ngh$|data-v-|data-react)/i.test(name)) ||
        (c.data &&
          /^data-/.test(name) &&
          !/^data-(testid|test|cy|qa)$/.test(name)) ||
        (c.base64 && /data:[^,]*;base64,/i.test(value))
      )
        el.removeAttribute(name);
    }
  }
  if (p.optimized) {
    const walk = document.createTreeWalker(
      root,
      NodeFilter.SHOW_COMMENT | NodeFilter.SHOW_TEXT,
    );
    const remove: Node[] = [];
    while (walk.nextNode()) {
      const n = walk.currentNode;
      if (n.nodeType === 8) {
        if (c.comments) remove.push(n);
      } else if (
        c.whitespace &&
        !n.parentElement?.closest("pre,code,script,style,textarea")
      )
        n.nodeValue = n.nodeValue?.replace(/[\t\n\r ]+/g, " ") || "";
    }
    remove.forEach((n) => n.parentNode?.removeChild(n));
  }
  if (profile !== "Full" && root.firstElementChild)
    summarize(root.firstElementChild, profile === "Smart");
  return documentRoot
    ? template.innerHTML.replace(
        /<(\/?)cp-wrapper-(html|head|body)(?=[\s>])/gi,
        "<$1$2",
      )
    : template.innerHTML;
}
