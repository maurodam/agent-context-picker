import { useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import {
  Settings2,
  MousePointer2,
  Trash2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  X,
  Check,
  Square,
  ScanLine,
  SlidersHorizontal,
  CodeXml,
  ExternalLink,
} from "lucide-react";
import { Button } from "../../components/ui/button";
import { usePanel } from "./store";
import {
  profiles,
  cssModes,
  formats,
  modes,
  send,
  type Snapshot,
} from "../../lib/model";
import { build, tokens } from "../../lib/export";
import { clean } from "../../lib/privacy";
import "./style.css";

function Icon({
  label,
  children,
  run,
  disabled = false,
}: {
  label: string;
  children: ReactNode;
  run: () => void;
  disabled?: boolean;
}) {
  return (
    <Button aria-label={label} title={label} onClick={run} disabled={disabled}>
      {children}
    </Button>
  );
}
function Choice<T extends string>({
  label,
  list,
  value,
  on,
}: {
  label: string;
  list: readonly T[];
  value: T;
  on: (v: T) => void;
}) {
  return (
    <select
      title={label}
      aria-label={label}
      value={value}
      onChange={(e) => on(e.target.value as T)}
    >
      {list.map((x) => (
        <option key={x}>{x}</option>
      ))}
    </select>
  );
}
function Reveal({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="overflow-hidden"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
function Group({
  title,
  children,
  icon,
}: {
  title: string;
  children: ReactNode;
  icon: ReactNode;
}) {
  const [open, set] = useState(false);
  return (
    <section>
      <button
        className="split w-full font-medium"
        aria-expanded={open}
        onClick={() => set(!open)}
      >
        <span className="row">
          {icon}
          {title}
        </span>
        {open ? <ChevronDown /> : <ChevronRight />}
      </button>
      <Reveal open={open}>
        <div className="pt-4 space-y-3">{children}</div>
      </Reveal>
    </section>
  );
}
const names = {
  html: "HTML",
  selector: "CSS selector",
  xpath: "XPath",
  parent: "Parent HTML",
  hierarchy: "DOM hierarchy",
  framework: "Framework",
  url: "Page URL & title",
  viewport: "Viewport",
  dimensions: "Dimensions",
  comments: "Comments",
  scripts: "Scripts",
  events: "Event handlers",
  frameworkAttrs: "Framework attributes",
  data: "Extra data attributes",
  base64: "Base64 resources",
  whitespace: "Extra whitespace",
  hidden: "Hidden elements",
  svg: "Large SVG contents",
};
function Checks({ group }: { group: "fields" | "cleaning" }) {
  const { p, change } = usePanel();
  const options = p[group];
  return (
    <div className="grid grid-cols-2 gap-3 text-[12px]">
      {Object.entries(options)
        .filter(
          ([k]) =>
            p.profile !== "Smart" || !["dimensions", "viewport"].includes(k),
        )
        .map(([k, v]) => (
          <label className="row" key={k}>
            <input
              type="checkbox"
              checked={v}
              onChange={() => change({ [group]: { ...options, [k]: !v } })}
            />
            {group === "cleaning" && k === "framework"
              ? names.frameworkAttrs
              : k === "url" && p.profile !== "Full"
                ? "Page path"
                : names[k as keyof typeof names]}
          </label>
        ))}
    </div>
  );
}
function Settings() {
  const { p, change, tab } = usePanel();
  return (
    <section className="space-y-3 bg-[var(--soft)]">
      <label className="split">
        Theme{" "}
        <Choice
          label="Theme"
          list={["System", "Light", "Dark"]}
          value={p.theme}
          on={(theme) => change({ theme })}
        />
      </label>
      <label className="split">
        Warn above (chars)
        <input
          className="w-28"
          type="number"
          min="1"
          value={p.limit}
          onChange={(e) => change({ limit: Math.max(1, +e.target.value) })}
        />
      </label>
      <label className="row">
        <input
          type="checkbox"
          checked={p.detect}
          onChange={() => change({ detect: !p.detect })}
        />
        Detect frameworks on capture
      </label>
      <label className="block">
        Sensitive attributes · next captures
        <input
          className="w-full mt-1"
          value={p.sensitive}
          onChange={(e) => change({ sensitive: e.target.value })}
        />
      </label>
      <p className="muted">
        Alt + Shift + P to toggle. Use ↑ / ↓ to navigate, Enter to pick and Esc
        to exit. Change activation in browser extension shortcuts.
      </p>
      <button
        className="row accent"
        onClick={() =>
          chrome.windows.create({
            type: "popup",
            url: chrome.runtime.getURL("sidepanel.html?tab=" + tab),
            width: 410,
            height: 790,
          })
        }
      >
        <ExternalLink /> Open detached panel
      </button>
    </section>
  );
}
function Card({
  item: x,
  index,
  copy,
}: {
  item: Snapshot;
  index: number;
  copy: (text: string) => void;
}) {
  const { p, s, edit, tab } = usePanel();
  const [open, set] = useState(false),
    [missing, mark] = useState(false);
  const html = clean(x.html, p, p.profile);
  function focus(key?: string) {
    void send<boolean>({ type: "focus", tab, key }).then((ok) => {
      if (key) mark(ok !== true);
    });
  }
  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      onMouseEnter={() => focus(x.key)}
      onMouseLeave={() => focus()}
      className="rounded-lg border p-2 mt-2"
    >
      <div className="row">
        <button
          className="row flex-1 min-w-0 text-left"
          aria-expanded={open}
          onClick={() => set(!open)}
        >
          {open ? <ChevronDown /> : <ChevronRight />}
          <span className="min-w-0">
            <code className="accent block truncate" title={x.selector}>
              {x.tag} · {x.selector}
            </code>
            <span className="muted block truncate">
              {x.framework?.component} {Math.round(x.rect.width!)} ×{" "}
              {Math.round(x.rect.height!)} · ~{tokens(html)} HTML tokens
            </span>
          </span>
        </button>
        <Icon
          label={x.visible ? "Exclude" : "Include"}
          run={() => edit({ op: "visibility", key: x.key })}
        >
          {x.visible ? <Eye /> : <EyeOff />}
        </Icon>
        <Icon
          label="Remove"
          run={() => {
            focus();
            edit({ op: "remove", key: x.key });
          }}
        >
          <X />
        </Icon>
      </div>
      {missing && (
        <p className="muted">Original node unavailable · saved snapshot</p>
      )}
      <Reveal open={open}>
        <pre className="my-2">{html || "Empty after filtering"}</pre>
        <div className="row">
          <Icon
            label="Move up"
            disabled={!index}
            run={() => edit({ op: "up", key: x.key })}
          >
            <ArrowUp />
          </Icon>
          <Icon
            label="Move down"
            disabled={index === s.items.length - 1}
            run={() => edit({ op: "down", key: x.key })}
          >
            <ArrowDown />
          </Icon>
          <Button
            size="default"
            className="ml-auto"
            onClick={async () =>
              copy(await build([{ ...x, visible: true }], s.instructions, p))
            }
          >
            <Copy />
            Copy element
          </Button>
        </div>
      </Reveal>
    </motion.article>
  );
}
function App() {
  const { p, s, change, edit, tab } = usePanel();
  const [settings, set] = useState(false),
    [output, setOutput] = useState(""),
    [notice, notify] = useState("");
  const raw = p.format === "Raw HTML";
  useEffect(() => {
    document.documentElement.style.colorScheme =
      p.theme === "System" ? "light dark" : p.theme.toLowerCase();
  }, [p.theme]);
  useEffect(() => {
    let live = true;
    setOutput("");
    build(s.items, s.instructions, p)
      .then((value) => {
        if (live) setOutput(value);
      })
      .catch(() => {
        if (live) notify("Could not generate context");
      });
    return () => {
      live = false;
    };
  }, [s.items, s.instructions, p]);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => notify(""), 1900);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  async function copy(text: string) {
    if (!text) return notify("Nothing to copy");
    try {
      await navigator.clipboard.writeText(text);
      notify("Copied");
    } catch {
      notify("Clipboard unavailable. Try downloading the context.");
    }
  }
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([output], { type: "text/plain;charset=utf-8" }),
    );
    a.download =
      "context." +
      {
        Markdown: "md",
        JSON: "json",
        "Raw HTML": "html.txt",
        "Plain text": "txt",
      }[p.format];
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const warnings = new Set(
    s.items
      .filter((x) => x.visible)
      .flatMap((x) => [
        ...x.warnings,
        ...(x.blocked && p.profile === "Full" && p.css === "Matched"
          ? ["Some CSS rules were inaccessible."]
          : []),
      ]),
  );
  if (
    (!p.optimized || !p.cleaning.scripts || !p.cleaning.events) &&
    s.items.length
  )
    warnings.add(
      "Unfiltered markup may contain scripts or private data. Review before sharing.",
    );
  if (output.length > p.limit)
    warnings.add("Above " + p.limit + " characters. Full output retained.");
  if (s.error) warnings.add(s.error);
  return (
    <div className="h-dvh flex flex-col">
      <header className="split px-4 py-3 border-b">
        <h1 className="row font-semibold text-[14px]">
          <img src="/icon/32.png" width="23" alt="" />
          Agent Context Picker
        </h1>
        <Icon label="Settings" run={() => set(!settings)}>
          {settings ? <X /> : <Settings2 />}
        </Icon>
      </header>
      <main className="flex-1 overflow-y-auto">
        <Reveal open={settings}>
          <Settings />
        </Reveal>
        <section className="row">
          <Button
            className="flex-1"
            variant={s.active ? "outline" : "default"}
            size="default"
            disabled={tab < 0}
            onClick={() => send({ type: "toggle", tab })}
          >
            {s.active ? (
              <>
                <Square />
                Stop
              </>
            ) : (
              <>
                <MousePointer2 />
                Pick
              </>
            )}
          </Button>
          <Choice
            label="Selection mode"
            list={modes}
            value={p.mode}
            on={(mode) => change({ mode })}
          />
          <Icon
            label="Clear selections"
            disabled={!s.items.length}
            run={() => edit({ op: "clear" })}
          >
            <Trash2 />
          </Icon>
        </section>
        <section>
          <div className="split">
            <h2>
              Selections <span className="muted ml-1">{s.items.length}</span>
            </h2>
            {s.active && (
              <span className="accent text-xs">Picking · Esc to stop</span>
            )}
          </div>
          {!s.items.length && (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-center py-6"
            >
              <ScanLine className="mx-auto accent mb-3 size-6!" />
              <p className="font-medium">
                {s.active
                  ? "Click an element on the page"
                  : "Pick an element to get started"}
              </p>
              <p className="muted mt-1">
                Shift + Click to select more than one.
              </p>
            </motion.div>
          )}
          <AnimatePresence initial={false}>
            {s.items.map((x, index) => (
              <Card key={x.key} item={x} index={index} copy={copy} />
            ))}
          </AnimatePresence>
        </section>
        <section>
          <h2 id="profile-label" className="mb-2">
            Context mode
          </h2>
          <div
            role="group"
            aria-labelledby="profile-label"
            className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--soft)] p-1"
          >
            {profiles.map((profile) => (
              <button
                key={profile}
                aria-pressed={profile === p.profile}
                className="h-8 rounded-md font-medium aria-pressed:bg-[var(--paper)] aria-pressed:shadow-sm aria-pressed:text-[var(--accent)]"
                onClick={() => change({ profile })}
              >
                {profile}
              </button>
            ))}
          </div>
          <p className="muted mt-2">
            {p.profile === "Smart"
              ? "Code references and a short HTML sample. No CSS."
              : p.profile === "Balanced"
                ? "HTML sample, layout styles and sizing."
                : "Complete markup with your configured CSS options."}
          </p>
        </section>
        <Group title="Context options" icon={<SlidersHorizontal />}>
          <label className="split">
            Export format
            <Choice
              label="Export format"
              list={formats}
              value={p.format}
              on={(format) => change({ format })}
            />
          </label>
          {p.profile === "Full" && (
            <label className="split">
              CSS extraction
              <Choice
                label="CSS extraction"
                list={cssModes}
                value={p.css}
                on={(css) => change({ css })}
              />
            </label>
          )}
          <Checks group="fields" />
        </Group>
        <Group title="HTML cleanup" icon={<CodeXml />}>
          <label className="row">
            <input
              type="checkbox"
              checked={p.optimized}
              onChange={() => change({ optimized: !p.optimized })}
            />
            Optimize HTML
          </label>
          {p.optimized ? (
            <>
              <p className="muted">Remove from output</p>
              <Checks group="cleaning" />
            </>
          ) : (
            <p className="muted">Raw markup with privacy filters applied.</p>
          )}
        </Group>
        <section>
          <label className="split mb-2 font-semibold" htmlFor="instructions">
            Instructions<span className="muted font-normal">Optional</span>
          </label>
          <textarea
            id="instructions"
            key={tab}
            rows={3}
            disabled={raw}
            defaultValue={s.instructions}
            ref={(node) => {
              if (node && document.activeElement !== node)
                node.value = s.instructions;
            }}
            placeholder={raw ? "HTML only" : "Describe the change you want…"}
            onChange={(e) =>
              edit({ op: "instructions", value: e.target.value })
            }
          />
        </section>
      </main>
      <footer className="p-4 border-t space-y-3">
        <div role="status">
          <AnimatePresence>
            {notice && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="row accent mb-2"
              >
                {notice === "Copied" && <Check />}
                {notice}
              </motion.div>
            )}
          </AnimatePresence>
          {[...warnings].map((w) => (
            <p key={w} className="text-[12px] mb-1 font-medium">
              ⚠ {w}
            </p>
          ))}
          <div className="split muted">
            <span>{output.length.toLocaleString()} characters</span>
            <span>~{tokens(output).toLocaleString()} tokens</span>
          </div>
        </div>
        <div className="row">
          <Button
            size="default"
            className="flex-1"
            variant="default"
            disabled={!output}
            onClick={() => copy(output)}
          >
            <Copy />
            Copy Context
          </Button>
          <Icon label="Download context" disabled={!output} run={download}>
            <Download />
          </Icon>
        </div>
      </footer>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user" transition={{ duration: 0.16 }}>
    <App />
  </MotionConfig>,
);
