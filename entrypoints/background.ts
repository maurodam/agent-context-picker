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
  const queues = new Map<number, Promise<Session | null>>();
  const read = async (id: number) =>
    ((await store.get(sessionKey(id)))[sessionKey(id)] as Session) || initial;
  function update(id: number, fn: (s: Session) => Session | null) {
    const key = sessionKey(id);
    const job = (queues.get(id) || Promise.resolve(null))
      .catch(() => null)
      .then(async () => {
        const next = fn(await read(id));
        if (!next) {
          await store.remove(key);
          return null;
        }
        try {
          await store.set({ [key]: next });
        } catch {
          throw Error(
            "Session storage full. Clear selections or pick a smaller element.",
          );
        }
        return next;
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
  async function toggle(tab: chrome.tabs.Tab) {
    const id = tab.id;
    if (id === undefined) return;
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
      await chrome.action.setBadgeText({ tabId: id, text: "" });
      await chrome.action.setTitle({
        tabId: id,
        title: "Toggle Agent Context Picker",
      });
    } catch {
      await chrome.action.setBadgeText({ tabId: id, text: "!" });
      await chrome.action.setTitle({
        tabId: id,
        title:
          "Open a normal webpage and click the extension icon to grant access.",
      });
    }
  }
  chrome.action.onClicked.addListener((tab) => void toggle(tab));
  chrome.commands.onCommand.addListener((name, tab) => {
    if (name === "toggle-picker" && tab) void toggle(tab);
  });
  chrome.tabs.onRemoved.addListener((id) => void update(id, () => null));
  async function handle(
    m: RequestMessage,
    sender: chrome.runtime.MessageSender,
  ) {
    const id = sender.tab?.id;
    if (id === undefined || sender.frameId !== 0) return;
    if (m.type === "options") return chrome.runtime.openOptionsPage();
    if (m.type === "session") return read(id);
    if (m.type === "edit") return update(id, (s) => edit(s, m.action));
    if (m.type === "capture")
      return update(id, (s) => ({ ...s, items: [...s.items, m.item] }));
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
    }
  }
  chrome.runtime.onMessage.addListener((m: RequestMessage, sender, reply) => {
    handle(m, sender).then(
      (v) => reply(v ?? true),
      (err) => reply({ failure: String(err.message) }),
    );
    return true;
  });
});
