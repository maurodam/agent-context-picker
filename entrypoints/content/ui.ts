import type { Snapshot } from "../../lib/model";
import { css } from "./style";

const svg = (body: string, box = "0 0 24 24") =>
  `<svg viewBox="${box}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const icons = {
  pencil: svg(
    '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  ),
  list: svg('<path d="M3 6h.01M3 12h.01M3 18h.01M8 6h13M8 12h13M8 18h13"/>'),
  copy: svg(
    '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  ),
  settings: svg(
    '<path d="M20 7h-9M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
  ),
  trash: svg(
    '<path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  ),
  x: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
  download: svg(
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  ),
  grip: '<svg viewBox="0 0 16 6" fill="currentColor" aria-hidden="true"><circle cx="4" cy="1.5" r="1.2"/><circle cx="8" cy="1.5" r="1.2"/><circle cx="12" cy="1.5" r="1.2"/><circle cx="4" cy="4.5" r="1.2"/><circle cx="8" cy="4.5" r="1.2"/><circle cx="12" cy="4.5" r="1.2"/></svg>',
};

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, string> = {},
  ...children: (Node | string)[]
) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props))
    if (k === "html") el.innerHTML = v;
    else if (k === "text") el.textContent = v;
    else el.setAttribute(k, v);
  el.append(...children);
  return el;
}
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));

export type QueueEntry = { item: Snapshot; el: Element | null };
export type Handlers = {
  pick(): void;
  copy(): void;
  download(): void;
  clear(): void;
  options(): void;
  close(): void;
  queue(open: boolean): void;
  remove(key: string): void;
  open(key: string): void;
  hover(key: string | null): void;
};

export function describe(el: Element) {
  return (
    el.localName +
    (el.id ? "#" + el.id : "") +
    [...el.classList]
      .slice(0, 3)
      .map((c) => "." + c)
      .join("")
  );
}

export function createUI(on: Handlers) {
  const host = document.createElement("div");
  host.style.cssText =
    "all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important";
  const shadow = host.attachShadow({ mode: "closed" });
  const root = h("div", { class: "root" });
  shadow.append(h("style", { text: css }), root);
  // Keep toolbar interaction away from page handlers that listen on bubbling.
  for (const name of [
    "click",
    "dblclick",
    "auxclick",
    "pointerdown",
    "pointerup",
    "mousedown",
    "mouseup",
    "contextmenu",
    "keydown",
    "keyup",
    "keypress",
    "focusin",
    "focusout",
  ])
    host.addEventListener(name, (e) => e.stopPropagation());

  // Highlight box, interpolated towards the target rectangle every frame.
  const box = h("div", { class: "box" }),
    tip = h("div", { class: "tip" });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const cur = { x: 0, y: 0, w: 0, h: 0 },
    goal = { x: 0, y: 0, w: 0, h: 0 };
  let boxEl: Element | null = null,
    shown = false,
    raf = 0,
    last = 0,
    tipW = 0;
  function measure() {
    if (!boxEl?.isConnected) return false;
    const r = boxEl.getBoundingClientRect();
    goal.x = r.x;
    goal.y = r.y;
    goal.w = r.width;
    goal.h = r.height;
    return true;
  }
  function label() {
    if (!boxEl) return;
    tip.replaceChildren(
      describe(boxEl),
      h("span", {
        text: Math.round(goal.w) + " × " + Math.round(goal.h),
      }),
    );
    tipW = tip.offsetWidth;
  }
  function paint() {
    box.style.transform = `translate3d(${cur.x}px,${cur.y}px,0)`;
    box.style.width = cur.w + "px";
    box.style.height = cur.h + "px";
    const tx = clamp(cur.x, 4, innerWidth - tipW - 4);
    const ty = clamp(
      cur.y >= 30 ? cur.y - 28 : cur.y + cur.h + 6,
      4,
      innerHeight - 28,
    );
    tip.style.transform = `translate3d(${tx}px,${ty}px,0)`;
  }
  function frame(t: number) {
    raf = 0;
    if (!measure()) return highlight(null);
    const dt = last ? Math.min(48, t - last) : 16;
    last = t;
    // Critically damped approach: frame-rate independent, no overshoot.
    const k = reduce.matches ? 1 : 1 - Math.exp(-dt / 42);
    let moving = false;
    for (const key of ["x", "y", "w", "h"] as const) {
      const d = goal[key] - cur[key];
      if (Math.abs(d) < 0.3) cur[key] = goal[key];
      else {
        cur[key] += d * k;
        moving = true;
      }
    }
    paint();
    if (moving) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  function highlight(el: Element | null, lock = false) {
    box.classList.toggle("locked", lock);
    if (!el?.isConnected) {
      boxEl = null;
      shown = false;
      cancelAnimationFrame(raf);
      raf = last = 0;
      box.classList.remove("on");
      tip.classList.remove("on");
      return;
    }
    const changed = el !== boxEl;
    boxEl = el;
    measure();
    if (changed) {
      const radius = getComputedStyle(el).borderRadius;
      box.style.borderRadius = radius.length < 40 ? radius : "2px";
      label();
    }
    if (!shown) {
      Object.assign(cur, goal);
      shown = true;
      box.classList.add("on");
      tip.classList.add("on");
      paint();
    }
    if (!raf) raf = requestAnimationFrame(frame);
  }
  /** Follow scrolling and resizing without easing. */
  function track() {
    if (!shown || !measure()) return;
    Object.assign(cur, goal);
    label();
    paint();
  }

  // Toolbar.
  const button = (icon: string, tip: string, run: () => void) => {
    const b = h("button", {
      class: "btn",
      "data-tip": tip,
      "aria-label": tip,
      html: icon,
    });
    b.addEventListener("click", run);
    return b;
  };
  const grip = h("div", { class: "grip", html: icons.grip, title: "Drag" });
  const pick = button(icons.pencil, "Select elements · Alt+Shift+P", on.pick);
  const queueBtn = button(icons.list, "Queue", () => setQueue(!queueOpen));
  const copyBtn = button(icons.copy, "Copy all", on.copy);
  let armed = 0;
  const clearBtn = button(icons.trash, "Clear queue", () => {
    if (!armed) {
      clearBtn.classList.add("armed");
      clearBtn.dataset.tip = "Click again to clear";
      armed = window.setTimeout(disarm, 2200);
      return;
    }
    disarm();
    on.clear();
  });
  function disarm() {
    clearTimeout(armed);
    armed = 0;
    clearBtn.classList.remove("armed");
    clearBtn.dataset.tip = "Clear queue";
  }
  clearBtn.classList.add("danger");
  const sep = () => h("div", { class: "sep" });
  const bar = h(
    "div",
    { class: "bar", role: "toolbar", "aria-label": "Agent Context Picker" },
    grip,
    pick,
    queueBtn,
    copyBtn,
    sep(),
    button(icons.settings, "Settings", on.options),
    clearBtn,
    sep(),
    button(icons.x, "Close", on.close),
  );
  const enter = (el: HTMLElement, name: string) => {
    el.classList.add(name);
    el.addEventListener("animationend", () => el.classList.remove(name), {
      once: true,
    });
  };
  grip.addEventListener("pointerdown", (e) => {
    const r = bar.getBoundingClientRect(),
      dx = e.clientX - r.left,
      dy = e.clientY - r.top;
    grip.setPointerCapture(e.pointerId);
    const move = (m: PointerEvent) => {
      Object.assign(bar.style, {
        left: clamp(m.clientX - dx, 4, innerWidth - r.width - 4) + "px",
        top: clamp(m.clientY - dy, 4, innerHeight - r.height - 4) + "px",
        right: "auto",
        bottom: "auto",
      });
      place();
    };
    grip.addEventListener("pointermove", move);
    grip.addEventListener(
      "lostpointercapture",
      () => grip.removeEventListener("pointermove", move),
      { once: true },
    );
  });

  // Queue panel, anchored beside the toolbar.
  let queueOpen = false;
  const closeQueue = h("button", {
    class: "x",
    "aria-label": "Close queue",
    html: icons.x,
  });
  const list = h("div", { class: "list" }),
    title = h("span"),
    foot = h("footer");
  const queue = h(
    "section",
    { class: "card queue", "aria-label": "Queue" },
    h("header", {}, h("div", { text: "Queue" }, title), closeQueue),
    list,
    foot,
  );
  closeQueue.addEventListener("click", () => setQueue(false));
  function setQueue(open: boolean) {
    queueOpen = open;
    queueBtn.classList.toggle("on", open);
    if (open) {
      root.append(queue);
      enter(queue, "pop");
      place();
    } else queue.remove();
    on.queue(open);
  }
  function place() {
    const b = bar.getBoundingClientRect();
    const fromBottom = innerHeight - b.bottom;
    queue.style.maxHeight = Math.min(560, innerHeight - fromBottom - 16) + "px";
    queue.style.bottom = fromBottom + "px";
    if (b.left > 360) {
      queue.style.right = innerWidth - b.left + 10 + "px";
      queue.style.left = "auto";
    } else {
      queue.style.left = b.right + 10 + "px";
      queue.style.right = "auto";
    }
    if (toast) {
      toast.style.right = innerWidth - b.right + "px";
      toast.style.bottom = innerHeight - b.top + 10 + "px";
    }
  }
  function render(
    entries: QueueEntry[],
    meta: { chars: number; tokens: number; warnings: string[] },
  ) {
    const n = entries.length;
    title.textContent = String(n);
    let badge = queueBtn.querySelector(".count");
    if (n) {
      badge ??= queueBtn.appendChild(h("span", { class: "count" }));
      badge.textContent = n > 99 ? "99+" : String(n);
    } else badge?.remove();
    copyBtn.toggleAttribute("disabled", !n);
    mark(entries);
    list.replaceChildren(
      ...(n
        ? entries.map(({ item, el }, i) => {
            const alive = !!el;
            const remove = h("button", {
              class: "x",
              "aria-label": "Remove",
              title: "Remove",
              html: icons.x,
            });
            remove.addEventListener("click", (e) => {
              e.stopPropagation();
              on.remove(item.key);
            });
            const note = item.note?.trim();
            const row = h(
              "div",
              {
                class: "item" + (alive ? "" : " stale"),
                role: "button",
                tabindex: "0",
                title: alive
                  ? "Edit request"
                  : "Original node unavailable · saved snapshot",
              },
              h("span", { class: "num", text: String(i + 1) }),
              h(
                "div",
                { class: "body" },
                h("div", {
                  class: "sel",
                  text:
                    item.tag +
                    (item.framework?.component
                      ? " · " + item.framework.component
                      : "") +
                    " · " +
                    item.selector,
                }),
                h("div", {
                  class: "note" + (note ? "" : " empty"),
                  text: note || "No request",
                }),
              ),
              remove,
            );
            row.addEventListener("click", () => on.open(item.key));
            row.addEventListener("keydown", (e) => {
              if (e.key === "Enter") on.open(item.key);
            });
            row.addEventListener("pointerenter", () => on.hover(item.key));
            row.addEventListener("pointerleave", () => on.hover(null));
            return row;
          })
        : [
            h("div", {
              class: "none",
              text: "Click the pencil, then an element on the page.",
            }),
          ]),
    );
    const download = h(
      "button",
      { class: "link", html: icons.download },
      "Download",
    );
    download.addEventListener("click", on.download);
    foot.replaceChildren(
      ...meta.warnings.map((w) => h("div", { class: "warn", text: "⚠ " + w })),
      h(
        "div",
        { class: "row" },
        h("span", {
          text:
            meta.chars.toLocaleString() +
            " characters · ~" +
            meta.tokens.toLocaleString() +
            " tokens",
        }),
        download,
      ),
    );
    if (queueOpen) place();
  }

  // Request popup.
  let settle: ((v: string | null) => void) | null = null;
  let popup: HTMLElement | null = null;
  function ask(anchor: Element | null, tag: string, value: string) {
    settle?.(null);
    const field = h("textarea", {
      rows: "3",
      "aria-label": "Request",
      placeholder:
        "Describe the change, e.g. make this text bigger with a gradient color",
    });
    field.value = value;
    const add = h("button", { class: "primary", text: value ? "Save" : "Add" });
    const cancel = h("button", { class: "ghost", text: "Cancel" });
    const close = h("button", {
      class: "x",
      "aria-label": "Cancel",
      html: icons.x,
    });
    const card = h(
      "div",
      { class: "card popup", role: "dialog", "aria-label": "Request" },
      h("div", { class: "head" }, h("div", { class: "tag", text: tag }), close),
      field,
      h(
        "div",
        { class: "actions" },
        h("span", {
          class: "hint",
          text: "Enter to add · Shift+Enter new line",
        }),
        cancel,
        add,
      ),
    );
    popup = card;
    root.append(card);
    enter(card, "pop");
    const w = card.offsetWidth,
      ph = card.offsetHeight;
    let left = innerWidth / 2 - w / 2,
      top = innerHeight / 2 - ph / 2;
    const r = anchor?.isConnected ? anchor.getBoundingClientRect() : null;
    if (r && r.bottom > 0 && r.top < innerHeight) {
      left = r.left;
      if (r.bottom + 10 + ph < innerHeight - 8) top = r.bottom + 10;
      else if (r.top - 10 - ph > 8) top = r.top - 10 - ph;
      else top = clamp(r.top + 10, 8, innerHeight - ph - 8);
    }
    card.style.left = clamp(left, 8, innerWidth - w - 8) + "px";
    card.style.top = clamp(top, 8, innerHeight - ph - 8) + "px";
    field.focus();
    field.setSelectionRange(value.length, value.length);
    return new Promise<string | null>((resolve) => {
      settle = (v) => {
        settle = null;
        popup = null;
        card.remove();
        resolve(v);
      };
      const done = () => settle?.(field.value.trim());
      add.addEventListener("click", done);
      cancel.addEventListener("click", () => settle?.(null));
      close.addEventListener("click", () => settle?.(null));
      field.addEventListener("keydown", (e) => {
        if (e.key === "Escape") settle?.(null);
        else if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
          e.preventDefault();
          done();
        }
      });
    });
  }

  let toast: HTMLElement | null = null,
    toastTimer = 0;
  function notify(text: string, error = false) {
    toast?.remove();
    clearTimeout(toastTimer);
    toast = h("div", {
      class: "toast" + (error ? " error" : ""),
      role: "status",
      text,
    });
    root.append(toast);
    place();
    toastTimer = window.setTimeout(
      () => {
        toast?.remove();
        toast = null;
      },
      error ? 4000 : 1800,
    );
  }

  /** Clipboard API first, then a selection-based copy as fallback. */
  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const area = h("textarea");
      area.value = text;
      root.append(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    }
  }

  // Numbered badges pinned to the top-left corner of queued elements.
  const layer = h("div");
  const marks = new Map<string, { node: HTMLElement; el: Element }>();
  let markRaf = 0;
  function mark(entries: QueueEntry[]) {
    const keep = new Set<string>();
    entries.forEach(({ item, el }, i) => {
      if (!el) return;
      keep.add(item.key);
      let m = marks.get(item.key);
      if (!m) {
        const node = h("button", { class: "mark" });
        node.addEventListener("click", () => on.open(item.key));
        node.addEventListener("pointerenter", () => on.hover(item.key));
        node.addEventListener("pointerleave", () => on.hover(null));
        layer.append(node);
        m = { node, el };
        marks.set(item.key, m);
      }
      m.el = el;
      const note = item.note?.trim();
      m.node.textContent = String(i + 1);
      m.node.title = i + 1 + ". " + (note || "No request");
      m.node.setAttribute("aria-label", "Edit request " + (i + 1));
    });
    for (const [key, m] of marks)
      if (!keep.has(key)) {
        m.node.remove();
        marks.delete(key);
      }
    if (!markRaf) placeMarks();
  }
  /** Follow layout, scrolling and animations while badges exist. */
  function placeMarks() {
    markRaf = 0;
    if (!host.isConnected || !marks.size) return;
    for (const { node, el } of marks.values()) {
      const r = el.isConnected ? el.getBoundingClientRect() : null;
      const out =
        !r ||
        (!r.width && !r.height) ||
        r.bottom < 0 ||
        r.right < 0 ||
        r.top > innerHeight ||
        r.left > innerWidth;
      node.hidden = out;
      if (out) continue;
      const left = clamp(r.left - 9, 2, innerWidth - 26) + "px",
        top = clamp(r.top - 9, 2, innerHeight - 26) + "px";
      if (node.style.left !== left) node.style.left = left;
      if (node.style.top !== top) node.style.top = top;
    }
    markRaf = requestAnimationFrame(placeMarks);
  }

  root.append(box, layer, tip);
  const onResize = () => {
    if (host.isConnected && queueOpen) place();
  };
  return {
    host,
    owns: (e: Event) => e.composedPath().includes(host),
    mount() {
      if (host.isConnected) return;
      root.append(bar);
      document.documentElement.append(host);
      enter(bar, "enter");
      addEventListener("resize", onResize);
      if (!markRaf) placeMarks();
    },
    unmount() {
      settle?.(null);
      setQueue(false);
      highlight(null);
      host.remove();
      cancelAnimationFrame(markRaf);
      markRaf = 0;
      removeEventListener("resize", onResize);
    },
    /** Reattach after a capture that detached the host. */
    restore() {
      if (!host.isConnected) document.documentElement.append(host);
    },
    theme(value: string) {
      root.dataset.theme = value;
    },
    picking(active: boolean) {
      pick.classList.toggle("on", active);
      pick.setAttribute("aria-pressed", String(active));
    },
    queueOpen: () => queueOpen,
    asking: () => !!popup,
    cancel: () => settle?.(null),
    highlight,
    track,
    render,
    ask,
    notify,
    copyText,
  };
}
