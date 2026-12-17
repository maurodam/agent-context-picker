import { defineBackground } from "wxt/utils/define-background";
import {
  edit,
  initial,
  sessionKey,
  type Session,
  type Control,
  type RequestMessage,
  type Framework,
} from "../lib/model";
import { probe } from "../lib/framework";
export default defineBackground(() => {
  const store = chrome.storage.session;
  const queues = new Map<number, Promise<void>>();
  function update(id: number, fn: (s: Session) => Session | null) {
    const key = sessionKey(id);
    const job = (queues.get(id) || Promise.resolve())
      .catch(() => {})
      .then(async () => {
        const next = fn(((await store.get(key))[key] as Session) || initial);
        if (!next) return store.remove(key);
        try {
          await store.set({ [key]: next });
        } catch {
          throw Error(
            "Session storage full. Clear selections or pick a smaller element.",
          );
        }
      });
    queues.set(id, job);
    const release = () => {
      if (queues.get(id) === job) queues.delete(id);
    };
    job.then(release, release);
    return job;
  }
  const post = (id: number, msg: Control) =>
    chrome.tabs.sendMessage(id, msg, { frameId: 0 });
  async function toggle(id: number) {
    try {
      try {
        await post(id, { type: "ping" });
      } catch {
        await chrome.scripting.executeScript({
          target: { tabId: id },
          files: ["content-scripts/content.js"],
        });
      }
      await post(id, { type: "toggle" });
    } catch {
      await update(id, (s) => ({
        ...s,
        active: false,
        error:
          "Open a normal webpage and click the extension icon to grant access.",
      }));
    }
  }
  function launch(tab: chrome.tabs.Tab) {
    const id = tab.id;
    if (id === undefined) return;
    const fallback = () =>
      chrome.windows.create({
        type: "popup",
        url: chrome.runtime.getURL("sidepanel.html?tab=" + id),
        width: 410,
        height: 790,
      });
    if (chrome.sidePanel?.open)
      void chrome.sidePanel.open({ windowId: tab.windowId }).catch(fallback);
    else void fallback();
    void toggle(id);
  }
  chrome.action.onClicked.addListener(launch);
  chrome.commands.onCommand.addListener((name, tab) => {
    if (name === "toggle-picker" && tab) launch(tab);
  });
  chrome.tabs.onRemoved.addListener((id) => void update(id, () => null));
  chrome.tabs.onUpdated.addListener((id, info) => {
    if (info.status === "loading")
      void update(id, (s) =>
        s.active ? { ...s, active: false } : s === initial ? null : s,
      );
  });
  async function handle(
    m: RequestMessage,
    sender: chrome.runtime.MessageSender,
  ) {
    if ("tab" in m) {
      if (!sender.url?.startsWith(chrome.runtime.getURL("sidepanel.html")))
        return;
      if (m.type === "edit") return update(m.tab, (s) => edit(s, m.action));
      if (m.type === "toggle") return toggle(m.tab);
      return post(m.tab, m).catch(() => false);
    }
    const id = sender.tab?.id;
    if (id === undefined || sender.frameId !== 0) return;
    if (m.type === "probe") {
      const result = await chrome.scripting.executeScript({
        target: { tabId: id },
        world: "MAIN",
        func: probe,
        args: [m.selector],
      });
      const f = result[0]?.result as Framework | undefined;
      if (
        f &&
        ["HTML", "React", "Angular", "Vue"].includes(f.name) &&
        typeof f.evidence === "string" &&
        (!f.component || typeof f.component === "string") &&
        JSON.stringify(f).length < 1500
      )
        return f;
      return;
    }
    return update(id, (s) =>
      m.type === "active"
        ? { ...s, active: m.active, error: m.error || "" }
        : { ...s, error: "", items: [...s.items, m.item] },
    );
  }
  chrome.runtime.onMessage.addListener((m: RequestMessage, sender, reply) => {
    handle(m, sender).then(
      (v) => reply(v ?? true),
      (err) => reply({ failure: String(err.message) }),
    );
    return true;
  });
});
