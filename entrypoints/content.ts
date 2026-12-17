import { defineContentScript } from "wxt/utils/define-content-script";
import { defaults, send, type Framework, type Control } from "../lib/model";
import { inspect } from "../lib/inspect";
import { selector } from "../lib/paths";
export default defineContentScript({
  registration: "runtime",
  main() {
    let prefs = defaults,
      active = false,
      target: Element | null = null,
      frame = 0,
      x = 0,
      y = 0,
      locked = false;
    let listeners = new AbortController();
    const refs = new Map<string, WeakRef<Element>>();
    const host = document.createElement("div");
    host.style.cssText =
      "all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important";
    const shadow = host.attachShadow({ mode: "closed" });
    const box = document.createElement("div"),
      tip = document.createElement("div");
    box.style.cssText =
      "position:fixed;background:#4385ff29;outline:2px solid #337aff;outline-offset:-2px";
    tip.style.cssText =
      "position:fixed;background:#142039;color:white;padding:5px 8px;border-radius:5px;font:12px/18px monospace;max-width:90vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
    shadow.append(box, tip);
    function draw() {
      frame = 0;
      if (!target?.isConnected) {
        host.remove();
        return;
      }
      const r = target.getBoundingClientRect();
      Object.assign(box.style, {
        top: r.y + "px",
        left: r.x + "px",
        width: r.width + "px",
        height: r.height + "px",
      });
      tip.textContent =
        target.localName +
        (target.id ? "#" + target.id : "") +
        [...target.classList]
          .slice(0, 3)
          .map((c) => "." + c)
          .join("") +
        "  " +
        Math.round(r.width) +
        " × " +
        Math.round(r.height);
      if (!host.isConnected) document.documentElement.append(host);
      tip.style.left =
        Math.max(0, Math.min(innerWidth - tip.offsetWidth, r.left)) + "px";
      tip.style.top =
        Math.max(
          0,
          Math.min(innerHeight - 30, r.top >= 34 ? r.top - 34 : r.bottom + 5),
        ) + "px";
    }
    function point() {
      const el = document.elementFromPoint(x, y);
      target = prefs.mode === "Container" ? el?.parentElement || el : el;
    }
    function refresh() {
      if (!frame)
        frame = requestAnimationFrame(() => {
          if (active && !locked) point();
          draw();
        });
    }
    function stop(error = "") {
      active = false;
      locked = false;
      target = null;
      listeners.abort();
      cancelAnimationFrame(frame);
      frame = 0;
      host.remove();
      void send({ type: "active", active, error });
    }
    async function capture(el: Element) {
      try {
        let f: Framework | undefined;
        if (prefs.detect) {
          const result = await Promise.race([
            send<Framework | undefined>({
              type: "probe",
              selector: selector(el, prefs.sensitive),
            }).catch(() => undefined),
            new Promise<undefined>((resolve) => setTimeout(resolve, 750)),
          ]);
          if (result?.name) f = result;
          if (
            prefs.mode === "Component" &&
            f?.component &&
            Number.isInteger(f.depth)
          ) {
            for (let i = 0; i < (f.depth || 0) && el.parentElement; i++)
              el = el.parentElement;
          }
        }
        if (!el.isConnected) throw Error("Element removed before capture.");
        host.remove();
        const item = inspect(el, prefs, f);
        if (prefs.mode === "Component" && !f?.component)
          item.warnings.push("No component found. Captured the element.");
        for (const [key, ref] of refs) if (!ref.deref()) refs.delete(key);
        refs.set(item.key, new WeakRef(el));
        if (active) refresh();
        const result = await send<{ failure?: string }>({
          type: "capture",
          item,
        });
        if (result.failure) throw Error(result.failure);
      } catch (err) {
        stop(String(err));
      }
    }
    function start() {
      active = true;
      listeners = new AbortController();
      const options = { capture: true, signal: listeners.signal };
      window.addEventListener(
        "pointermove",
        (e) => {
          e.stopImmediatePropagation();
          x = e.clientX;
          y = e.clientY;
          locked = false;
          refresh();
        },
        options,
      );
      for (const name of [
        "pointerdown",
        "pointerup",
        "mousedown",
        "mouseup",
        "click",
        "dblclick",
        "auxclick",
        "contextmenu",
        "dragstart",
      ]) {
        window.addEventListener(
          name,
          (e) => {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (name === "click") {
              const event = e as MouseEvent;
              if (!locked) {
                x = event.clientX;
                y = event.clientY;
                point();
              }
              const el = target;
              if (!event.shiftKey && prefs.mode !== "Multi-select") stop();
              if (el) void capture(el);
            }
          },
          options,
        );
      }
      window.addEventListener(
        "keydown",
        (e) => {
          if (!["Escape", "ArrowUp", "ArrowDown", "Enter"].includes(e.key))
            return;
          e.preventDefault();
          e.stopImmediatePropagation();
          if (e.key === "Escape") return stop();
          if (!target) return;
          if (e.key === "Enter") {
            const el = target;
            if (!e.shiftKey && prefs.mode !== "Multi-select") stop();
            void capture(el);
            return;
          }
          locked = true;
          target =
            (e.key === "ArrowUp"
              ? target.parentElement
              : target.firstElementChild) || target;
          refresh();
        },
        options,
      );
      window.addEventListener("scroll", refresh, options);
      window.addEventListener("resize", refresh, options);
      window.addEventListener("pagehide", () => stop(), options);
      void send({ type: "active", active });
    }
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.prefs) {
        prefs = changes.prefs.newValue as typeof defaults;
        if (active) {
          locked = false;
          refresh();
        }
      }
    });
    chrome.runtime.onMessage.addListener((m: Control, _, reply) => {
      if (m.type === "toggle") {
        chrome.storage.local.get("prefs").then((data) => {
          prefs = (data.prefs as typeof defaults) || defaults;
          if (active) stop();
          else start();
          reply(true);
        });
        return true;
      }
      if (m.type === "focus" && !active) {
        target = m.key ? refs.get(m.key)?.deref() || null : null;
        refresh();
        reply(!m.key || !!target?.isConnected);
      } else reply(true);
    });
  },
});
