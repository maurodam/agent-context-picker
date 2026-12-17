import type { Snapshot } from "./model";

// Keep the selected node searchable, with a sample of its children.
// Work exclusively on a detached, privacy-filtered fragment.
export function summarize(root: Element, smart: boolean) {
  const max = smart ? 360 : 1100;
  if (root.outerHTML.length <= max) return;
  const count = root.childElementCount;
  const label = (root.textContent || "").replace(/\s+/g, " ").trim();
  const children = [...root.children].slice(0, smart ? 1 : 4);
  // Preserve direct labels on controls containing an icon or spinner.
  const direct = [...root.childNodes]
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  const identity =
    /^(id|class|name|type|role|aria-label|alt|title|placeholder|data-(testid|test|cy|qa)|routerlink)$/i;
  function simplify(el: Element) {
    for (const attr of [...el.attributes]) {
      if (!identity.test(attr.name)) el.removeAttribute(attr.name);
      else if (attr.value.length > 96)
        attr.value = attr.value.slice(0, 96) + "…";
    }
  }
  simplify(root);
  root.replaceChildren();
  for (const child of children) {
    simplify(child);
    const text = (child.textContent || "").replace(/\s+/g, " ").trim();
    child.textContent = text.length > 64 ? text.slice(0, 64) + "…" : text;
    if (root.outerHTML.length + child.outerHTML.length > max) break;
    root.append(child);
  }
  const omitted = count - root.childElementCount;
  const text = root.childElementCount ? direct : label;
  if (text) root.append(text.length > 96 ? text.slice(0, 96) + "…" : text);
  root.after(
    document.createComment(
      " summarized" +
        (omitted ? " · " + omitted + " direct children omitted" : "") +
        " ",
    ),
  );
}

export function layoutStyles(styles: Snapshot["computed"]) {
  const out: Record<string, string> = {};
  for (const prop of ["padding", "margin", "border-radius"]) {
    const edges =
      prop === "border-radius"
        ? ["top-left", "top-right", "bottom-right", "bottom-left"].map(
            (side) => "border-" + side + "-radius",
          )
        : ["top", "right", "bottom", "left"].map((side) => prop + "-" + side);
    const values = edges.map((k) => styles[k]);
    if (values.every(Boolean) && values.every((v) => !v?.includes(" "))) {
      if (values[3] === values[1]) {
        values.pop();
        if (values[2] === values[0]) {
          values.pop();
          if (values[0] === values[1]) values.pop();
        }
      }
      if (values.some((v) => v !== "0px")) out[prop] = values.join(" ");
    } else
      for (const edge of edges)
        if (styles[edge] && styles[edge] !== "0px") out[edge] = styles[edge]!;
  }
  for (const k of [
    "display",
    "position",
    "flex-direction",
    "flex-wrap",
    "align-items",
    "justify-content",
    "row-gap",
    "column-gap",
    "grid-template-columns",
    "font-size",
    "font-weight",
    "color",
    "background-color",
    "text-align",
    "overflow-x",
    "overflow-y",
    "opacity",
    "visibility",
    "box-shadow",
  ]) {
    const value = styles[k];
    if (
      !value ||
      [
        "static",
        "auto",
        "normal",
        "none",
        "row",
        "nowrap",
        "400",
        "visible",
        "start",
        "1",
        "rgba(0, 0, 0, 0)",
      ].includes(value)
    )
      continue;
    out[k] =
      value.length > 120 ? value.slice(0, 120) + "… [summarized]" : value;
  }
  return out;
}
