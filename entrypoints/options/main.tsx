import { useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import {
  Settings2,
  ChevronDown,
  ChevronRight,
  SlidersHorizontal,
  CodeXml,
} from "lucide-react";
import { usePrefs } from "./store";
import { profiles, cssModes, formats, modes } from "../../lib/model";
import "./style.css";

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
  const { p, change } = usePrefs();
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
  const { p, change } = usePrefs();
  return (
    <div className="space-y-3">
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
        Alt + Shift + P or the toolbar icon shows the floating bar. The pencil
        toggles selection. Use ↑ / ↓ to navigate, Enter to pick and Esc to exit.
        Change activation in browser extension shortcuts.
      </p>
    </div>
  );
}
const modeHelp: Record<(typeof modes)[number], string> = {
  Element:
    "Outlines and captures exactly the element under the pointer. After you add the request, the pencil turns off.",
  Container:
    "Outlines and captures the direct parent of the element under the pointer, useful for cards, rows and wrappers. After you add the request, the pencil turns off.",
  Component:
    "Outlines the element under the pointer; on click it detects Angular, React or Vue and climbs to the component's host element. Needs “Detect frameworks on capture”. Without a component it captures the element and adds a warning. The pencil turns off after each request.",
  "Multi-select":
    "Captures the element under the pointer like Element, but the pencil stays active after each request so you can queue several in a row. Press Esc or the pencil to stop.",
};
function App() {
  const { p, change } = usePrefs();
  useEffect(() => {
    document.documentElement.style.colorScheme =
      p.theme === "System" ? "light dark" : p.theme.toLowerCase();
  }, [p.theme]);
  return (
    <div className="max-w-[460px] mx-auto my-6 rounded-xl border overflow-hidden">
      <header className="row px-4 py-3 border-b">
        <img src="/icon/32.png" width="23" alt="" />
        <h1 className="font-semibold text-[14px]">
          Agent Context Picker · Settings
        </h1>
      </header>
      <section>
        <label className="split">
          Selection mode
          <Choice
            label="Selection mode"
            list={modes}
            value={p.mode}
            on={(mode) => change({ mode })}
          />
        </label>
        <p className="muted mt-2" aria-live="polite">
          {modeHelp[p.mode]}
        </p>
        <p className="muted mt-1">
          In every mode ↑ / ↓ move to the parent or first child, Shift + click
          keeps the pencil active and Esc stops.
        </p>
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
      <Group title="General" icon={<Settings2 />}>
        <Settings />
      </Group>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user" transition={{ duration: 0.16 }}>
    <App />
  </MotionConfig>,
);
