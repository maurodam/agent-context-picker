import { create } from "zustand";
import {
  defaults,
  initial,
  send,
  sessionKey,
  type Edit,
  type Prefs,
  type Session,
} from "../../lib/model";
export const usePanel = create<{
  tab: number;
  p: Prefs;
  s: Session;
  change: (patch: Partial<Prefs>) => void;
  edit: (action: Edit) => void;
}>((set, get) => ({
  tab: -1,
  p: defaults,
  s: initial,
  change: (patch) => {
    const prefs = { ...get().p, ...patch };
    set({ p: prefs });
    void chrome.storage.local.set({ prefs });
  },
  edit: (action) => void send({ type: "edit", tab: get().tab, action }),
}));
const fixed = Number(new URLSearchParams(location.search).get("tab"));
async function load(tab: number) {
  usePanel.setState({ tab, s: initial });
  const key = sessionKey(tab);
  const data = await chrome.storage.session.get(key);
  if (tab === usePanel.getState().tab)
    usePanel.setState({ s: (data[key] as Session) || initial });
}
chrome.storage.onChanged.addListener((changes, area) => {
  const change = changes[sessionKey(usePanel.getState().tab)];
  if (area === "session" && change)
    usePanel.setState({ s: (change.newValue as Session) || initial });
  if (area === "local" && changes.prefs)
    usePanel.setState({
      p: { ...defaults, ...(changes.prefs.newValue as Partial<Prefs>) },
    });
});
chrome.storage.local
  .get("prefs")
  .then((data) =>
    usePanel.setState({
      p: { ...defaults, ...(data.prefs as Partial<Prefs>) },
    }),
  );
if (fixed) void load(fixed);
else
  chrome.windows.getCurrent().then(async (win) => {
    chrome.tabs.onActivated.addListener((info) => {
      if (info.windowId === win.id) void load(info.tabId);
    });
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (tab?.id) void load(tab.id);
  });
