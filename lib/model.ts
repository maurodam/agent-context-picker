export const modes = [
  "Element",
  "Component",
  "Container",
  "Multi-select",
] as const;
export const profiles = ["Smart", "Balanced", "Full"] as const;
export const formats = ["Markdown", "JSON", "Raw HTML", "Plain text"] as const;
export const cssModes = ["None", "Relevant", "All", "Matched"] as const;
export const fields = {
  html: true,
  selector: true,
  xpath: false,
  parent: false,
  hierarchy: false,
  framework: true,
  url: true,
  viewport: true,
  dimensions: true,
};
export const cleaning = {
  comments: true,
  scripts: true,
  events: true,
  framework: true,
  data: false,
  base64: true,
  whitespace: true,
  hidden: false,
  svg: true,
};
export const defaults = {
  profile: profiles[0] as (typeof profiles)[number],
  mode: modes[0] as (typeof modes)[number],
  format: formats[0] as (typeof formats)[number],
  css: cssModes[1] as (typeof cssModes)[number],
  fields,
  cleaning,
  optimized: true,
  theme: "System",
  limit: 50000,
  sensitive: "data-email, data-phone, data-user",
  detect: true,
};
export type Prefs = typeof defaults;
export type Framework = {
  name: "Angular" | "React" | "Vue" | "HTML";
  component?: string;
  depth?: number;
  evidence: string;
};
export type Snapshot = {
  key: string;
  visible: boolean;
  tag: string;
  id: string;
  classes: string[];
  attributes: Record<string, string>;
  selector: string;
  xpath: string;
  html: string;
  inner: string;
  text: string;
  parent: string;
  hierarchy: string[];
  rect: Record<string, number>;
  url: string;
  title: string;
  viewport: string;
  computed: Record<string, string>;
  rules: string[];
  blocked: number;
  framework?: Framework;
  warnings: string[];
  /** The user's change request for this element, typed in the note popup. */
  note?: string;
};
export type Session = {
  items: Snapshot[];
  instructions: string;
};
export const initial: Session = {
  items: [],
  instructions: "",
};
export type Edit =
  | { op: "clear" }
  | { op: "instructions"; value: string }
  | { op: "note"; key: string; value: string }
  | { op: "remove" | "up" | "down" | "visibility"; key: string };
export function edit(s: Session, a: Edit): Session {
  if (a.op === "instructions") return { ...s, instructions: a.value };
  if (a.op === "clear") return { ...s, items: [] };
  const items = s.items.slice(),
    i = items.findIndex((x) => x.key === a.key);
  if (i < 0) return s;
  if (a.op === "remove") items.splice(i, 1);
  else if (a.op === "note") items[i] = { ...items[i]!, note: a.value };
  else if (a.op === "visibility")
    items[i] = { ...items[i]!, visible: !items[i]!.visible };
  else {
    const j = i + (a.op === "up" ? -1 : 1);
    if (items[j]) [items[i], items[j]] = [items[j]!, items[i]!];
  }
  return { ...s, items };
}
/** Worker → document. */
export type Control = { type: "toggle" } | { type: "ping" };
/** Document → worker. The sender tab owns the session. */
export type RequestMessage =
  | { type: "session" }
  | { type: "edit"; action: Edit }
  | { type: "capture"; item: Snapshot }
  | { type: "probe"; selector: string }
  | { type: "options" };
export function send<T = void>(msg: RequestMessage): Promise<T> {
  return chrome.runtime.sendMessage(msg);
}
export const sessionKey = (id: number) => "tab-" + id;
