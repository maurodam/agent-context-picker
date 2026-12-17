import type { Framework } from "./model";
// Serialized by scripting.executeScript. Keep this function self-contained.
export function probe(path: string): Framework {
  const el = document.querySelector(path);
  const ng = (
    window as Window & { ng?: { getComponent?: (e: Element) => object } }
  ).ng;
  let angular = false,
    host: Framework | undefined;
  let depth = 0;
  for (let n = el; n; n = n.parentElement, depth++) {
    try {
      const instance = ng?.getComponent?.(n);
      if (instance)
        return {
          name: "Angular",
          component: instance.constructor.name + " (" + n.localName + ")",
          depth,
          evidence: "ng.getComponent",
        };
    } catch {}
    const keys = Object.getOwnPropertyNames(n);
    const vue =
      Reflect.get(n, "__vueParentComponent") || Reflect.get(n, "__vue__");
    if (vue) {
      const type = vue.type || vue.$options;
      const node = vue.vnode?.el || vue.$el;
      let ancestor = el,
        d = 0;
      while (ancestor && ancestor !== node) {
        ancestor = ancestor.parentElement;
        d++;
      }
      return {
        name: "Vue",
        component: type?.name || type?.__name || type?._componentTag,
        depth: ancestor ? d : depth,
        evidence: "Vue runtime, inferred host",
      };
    }
    const key = keys.find((k) => k.startsWith("__reactFiber$"));
    if (key) {
      let fiber = Reflect.get(n, key),
        hostDepth = depth;
      for (let i = 0; fiber && i < 150; i++, fiber = fiber.return) {
        if (
          typeof fiber.type === "string" &&
          fiber.stateNode instanceof Element
        ) {
          let a = el,
            d = 0;
          while (a && a !== fiber.stateNode) {
            d++;
            a = a.parentElement;
          }
          if (a) hostDepth = d;
        }
        const name =
          fiber.type?.displayName ||
          fiber.type?.name ||
          fiber.type?.render?.name;
        if (name)
          return {
            name: "React",
            component: name,
            depth: hostDepth,
            evidence: "React Fiber, inferred host",
          };
      }
      return { name: "React", evidence: "React Fiber" };
    }
    angular ||=
      n.hasAttribute("ng-version") ||
      keys.includes("__ngContext__") ||
      n.getAttributeNames().some((a) => a.startsWith("_ng"));
    if (
      !host &&
      (n.localName.includes("-") ||
        n.getAttributeNames().some((a) => a.startsWith("_nghost")))
    )
      host = {
        name: "Angular",
        component: n.localName,
        depth,
        evidence: "Inferred from Angular markup",
      };
  }
  return angular
    ? host || { name: "Angular", evidence: "Inferred from Angular markup" }
    : { name: "HTML", evidence: "No framework identified" };
}
