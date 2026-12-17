import { create } from "zustand";
import { defaults, type Prefs } from "../../lib/model";
export const usePrefs = create<{
  p: Prefs;
  change: (patch: Partial<Prefs>) => void;
}>((set, get) => ({
  p: defaults,
  change: (patch) => {
    const prefs = { ...get().p, ...patch };
    set({ p: prefs });
    void chrome.storage.local.set({ prefs });
  },
}));
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.prefs)
    usePrefs.setState({
      p: { ...defaults, ...(changes.prefs.newValue as Partial<Prefs>) },
    });
});
chrome.storage.local.get("prefs").then((data) =>
  usePrefs.setState({
    p: { ...defaults, ...(data.prefs as Partial<Prefs>) },
  }),
);
