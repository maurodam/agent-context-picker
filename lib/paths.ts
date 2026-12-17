export function selector(el: Element, excluded = "") {
  const parts: string[] = [];
  for (let n: Element | null = el; n; n = n.parentElement) {
    const tag = CSS.escape(n.localName);
    const candidates: string[] = [];
    for (const a of [
      "id",
      "data-testid",
      "data-test",
      "data-cy",
      "aria-label",
      "name",
      "role",
    ]) {
      const v = n.getAttribute(a);
      if (
        v &&
        !excluded
          .toLowerCase()
          .split(/[\s,]+/)
          .includes(a)
      )
        candidates.push(
          a === "id"
            ? "#" + CSS.escape(v)
            : tag + "[" + a + '="' + CSS.escape(v) + '"]',
        );
    }
    if (n.classList.length && !excluded.includes("class"))
      candidates.push(
        tag + [...n.classList].map((x) => "." + CSS.escape(x)).join(""),
      );
    candidates.push(tag);
    for (const candidate of candidates) {
      const path = [candidate, ...parts].join(" > ");
      const matches = el.ownerDocument.querySelectorAll(path);
      if (matches.length === 1 && matches[0] === el) return path;
    }
    const index = n.parentElement
      ? [...n.parentElement.children].indexOf(n) + 1
      : 1;
    parts.unshift(tag + ":nth-child(" + index + ")");
  }
  const path = parts.join(" > ");
  if (document.querySelector(path) !== el)
    throw Error("Element no longer available");
  return path;
}
export function xpath(el: Element) {
  const parts = [];
  for (let n: Element | null = el; n; n = n.parentElement) {
    let i = 1;
    for (
      let prev = n.previousElementSibling;
      prev;
      prev = prev.previousElementSibling
    )
      if (prev.localName === n.localName) i++;
    parts.unshift(
      (n.namespaceURI === "http://www.w3.org/1999/xhtml"
        ? n.localName
        : '*[local-name()="' + n.localName + '"]') +
        "[" +
        i +
        "]",
    );
  }
  return "/" + parts.join("/");
}
