import { defineContentScript } from "wxt/utils/define-content-script";
import {
  defaults,
  initial,
  send,
  type Edit,
  type Framework,
  type Control,
  type Prefs,
  type Session,
  type Snapshot,
} from "../../lib/model";
import { inspect } from "../../lib/inspect";
import { selector } from "../../lib/paths";
import { build, tokens } from "../../lib/export";
import { createUI } from "./ui";
type Failure = { failure?: string };
export default defineContentScript({
  registration: "runtime",
  main() {
    let prefs: Prefs = defaults,
      session: Session = initial,
      shown = false,
      active = false,
      target: Element | null = null,
      frame = 0,
      x = 0,
      y = 0,
      locked = false,
      hovering = false;
    let listeners = new AbortController();
    const refs = new Map<string, WeakRef<Element>>();
    const live = (key: string) => {
      const el = refs.get(key)?.deref();
      return el?.isConnected ? el : null;
    };
    const ui = createUI({
      pick: () => (active ? stop() : start()),
      copy: () => void copy(),
      download: () => void download(),
      clear: () => void change({ op: "clear" }),
      options: () => void send({ type: "options" }),
      close: hide,
      queue: (open) => open && void render(),
      remove: (key) => {
        hovering = false;
        ui.highlight(null);
        void change({ op: "remove", key });
      },
      open: (key) => void reopen(key),
      hover(key) {
        if (ui.asking()) return;
        hovering = !!key;
        ui.highlight(key ? live(key) : null);
      },
    });
    function fail(err: unknown) {
      ui.notify(String(err instanceof Error ? err.message : err), true);
    }
    async function reply(msg: Parameters<typeof send>[0]) {
      const result = await send<Session & Failure>(msg);
      if (result?.failure) throw Error(result.failure);
      session = result && "items" in result ? result : initial;
      void render();
    }
    const change = (action: Edit) =>
      reply({ type: "edit", action }).catch(fail);
    let renders = 0;
    async function render() {
      const ticket = ++renders;
      const items = session.items;
      const entries = items.map((item) => ({ item, el: live(item.key) }));
      const warnings = new Set(
        items
          .filter((x) => x.visible)
          .flatMap((x) => [
            ...x.warnings,
            ...(x.blocked && prefs.profile === "Full" && prefs.css === "Matched"
              ? ["Some CSS rules were inaccessible."]
              : []),
          ]),
      );
      if (
        (!prefs.optimized ||
          !prefs.cleaning.scripts ||
          !prefs.cleaning.events) &&
        items.length
      )
        warnings.add(
          "Unfiltered markup may contain scripts or private data. Review before sharing.",
        );
      let output = "";
      if (ui.queueOpen())
        output = await build(items, session.instructions, prefs).catch(
          () => "",
        );
      if (ticket !== renders) return;
      if (output.length > prefs.limit)
        warnings.add(
          "Above " + prefs.limit + " characters. Full output retained.",
        );
      ui.render(entries, {
        chars: output.length,
        tokens: tokens(output),
        warnings: [...warnings],
      });
    }
    async function copy() {
      try {
        const text = await build(session.items, session.instructions, prefs);
        if (!text) return ui.notify("Nothing to copy");
        if (!(await ui.copyText(text)))
          return ui.notify(
            "Clipboard unavailable. Use Download instead.",
            true,
          );
        const n = session.items.filter((x) => x.visible).length;
        ui.notify(
          "Copied " +
            n +
            (n === 1 ? " request" : " requests") +
            " to clipboard",
        );
      } catch (err) {
        fail(err);
      }
    }
    async function download() {
      const text = await build(session.items, session.instructions, prefs);
      if (!text) return ui.notify("Nothing to download");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([text], { type: "text/plain;charset=utf-8" }),
      );
      a.download =
        "context." +
        {
          Markdown: "md",
          JSON: "json",
          "Raw HTML": "html.txt",
          "Plain text": "txt",
        }[prefs.format];
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    function point() {
      const el = document.elementFromPoint(x, y);
      target =
        !el || el === ui.host
          ? null
          : prefs.mode === "Container"
            ? el.parentElement || el
            : el;
    }
    function refresh() {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (ui.asking() || hovering) return;
          if (!locked) point();
          ui.highlight(target);
        });
    }
    /** Resolve the element to capture, climbing to a component host if asked. */
    async function resolve(el: Element) {
      let f: Framework | undefined;
      if (prefs.detect) {
        const result = await Promise.race([
          send<Framework | undefined>({
            type: "probe",
            selector: selector(el, prefs.sensitive),
          }).catch(() => undefined),
          new Promise<undefined>((done) => setTimeout(done, 750)),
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
      return { el, f };
    }
    function snapshot(el: Element, f?: Framework) {
      if (!el.isConnected) throw Error("Element removed before capture.");
      // The overlay lives under <html>; keep it out of captured markup.
      const outer = el.contains(ui.host);
      if (outer) ui.host.remove();
      try {
        const item = inspect(el, prefs, f);
        if (prefs.mode === "Component" && !f?.component)
          item.warnings.push("No component found. Captured the element.");
        return item;
      } finally {
        if (outer) ui.restore();
      }
    }
    const tag = (item: Snapshot) =>
      item.tag +
      (item.framework?.component ? " · " + item.framework.component : "") +
      " · " +
      item.selector;
    /** Click or Enter on an element: capture it, then ask for the request. */
    async function choose(picked: Element, shift: boolean) {
      const keep = shift || prefs.mode === "Multi-select";
      locked = true;
      ui.highlight(picked, true);
      let item: Snapshot, el: Element;
      try {
        const found = await resolve(picked);
        el = found.el;
        item = snapshot(el, found.f);
      } catch (err) {
        locked = false;
        ui.highlight(null);
        return fail(err);
      }
      for (const [key, ref] of refs) if (!ref.deref()) refs.delete(key);
      refs.set(item.key, new WeakRef(el));
      ui.highlight(el, true);
      const note = await ui.ask(el, tag(item), "");
      locked = false;
      ui.highlight(null);
      if (note === null) return;
      item.note = note;
      await reply({ type: "capture", item }).then(
        () => ui.notify("Added to queue · " + session.items.length),
        fail,
      );
      if (!keep && active) stop();
    }
    async function reopen(key: string) {
      const item = session.items.find((x) => x.key === key);
      if (!item) return;
      const el = live(key);
      const r = el?.getBoundingClientRect();
      if (el && r && (r.bottom < 0 || r.top > innerHeight))
        el.scrollIntoView({ block: "center" });
      hovering = false;
      ui.highlight(el, true);
      const note = await ui.ask(el, tag(item), item.note || "");
      ui.highlight(null);
      if (note !== null && note !== (item.note || ""))
        await change({ op: "note", key, value: note });
    }
    function stop() {
      active = false;
      locked = false;
      target = null;
      listeners.abort();
      cancelAnimationFrame(frame);
      frame = 0;
      if (ui.asking()) ui.cancel();
      ui.highlight(null);
      ui.picking(false);
    }
    function start() {
      if (active) return;
      active = true;
      ui.picking(true);
      listeners = new AbortController();
      const options = { capture: true, signal: listeners.signal };
      window.addEventListener(
        "pointermove",
        (e) => {
          if (ui.owns(e)) {
            if (!hovering && !ui.asking() && !locked) ui.highlight(null);
            return;
          }
          e.stopImmediatePropagation();
          x = e.clientX;
          y = e.clientY;
          if (!ui.asking()) locked = false;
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
            if (ui.owns(e)) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            if (name !== "click" || ui.asking()) return;
            const event = e as MouseEvent;
            if (!locked) {
              x = event.clientX;
              y = event.clientY;
              point();
            }
            if (target) void choose(target, event.shiftKey);
          },
          options,
        );
      }
      window.addEventListener(
        "keydown",
        (e) => {
          if (ui.owns(e)) return;
          if (!["Escape", "ArrowUp", "ArrowDown", "Enter"].includes(e.key))
            return;
          e.preventDefault();
          e.stopImmediatePropagation();
          if (e.key === "Escape") return ui.asking() ? ui.cancel() : stop();
          if (!target || ui.asking()) return;
          if (e.key === "Enter") return void choose(target, e.shiftKey);
          locked = true;
          target =
            (e.key === "ArrowUp"
              ? target.parentElement
              : target.firstElementChild) || target;
          ui.highlight(target);
        },
        options,
      );
      window.addEventListener("pagehide", () => stop(), options);
    }
    function show() {
      shown = true;
      ui.theme(prefs.theme);
      ui.mount();
      void reply({ type: "session" }).catch(fail);
      start();
    }
    function hide() {
      stop();
      ui.unmount();
      shown = false;
    }
    addEventListener("scroll", () => shown && ui.track(), {
      capture: true,
      passive: true,
    });
    addEventListener("resize", () => shown && ui.track(), { passive: true });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes.prefs) return;
      prefs = { ...defaults, ...(changes.prefs.newValue as Partial<Prefs>) };
      ui.theme(prefs.theme);
      if (active && !ui.asking()) {
        locked = false;
        refresh();
      }
      if (shown) void render();
    });
    chrome.runtime.onMessage.addListener((m: Control, _, respond) => {
      if (m.type === "toggle") {
        chrome.storage.local.get("prefs").then((data) => {
          prefs = { ...defaults, ...(data.prefs as Partial<Prefs>) };
          if (shown) hide();
          else show();
          respond(true);
        });
        return true;
      }
      respond(true);
    });
  },
});
