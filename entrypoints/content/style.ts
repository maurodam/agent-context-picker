export const css = `
.root {
  color-scheme: light dark;
  --paper: light-dark(#ffffff, #1c1d22);
  --ink: light-dark(#20232a, #f1f3f6);
  --muted: light-dark(#606978, #a3abb9);
  --line: light-dark(#e3e6eb, #34373f);
  --soft: light-dark(#f3f5f8, #272a31);
  --accent: #2563eb;
  --accent-ink: light-dark(#1d55cf, #91b7ff);
  --shadow: 0 10px 32px rgb(0 0 0 / 0.18), 0 0 0 1px rgb(0 0 0 / 0.05);
  --ease: cubic-bezier(0.2, 0.8, 0.2, 1);
  font: 13px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: var(--ink);
  -webkit-font-smoothing: antialiased;
}
.root[data-theme="Light"] { color-scheme: light; }
.root[data-theme="Dark"] { color-scheme: dark; }
* { box-sizing: border-box; }
button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; cursor: pointer; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
svg { width: 18px; height: 18px; flex-shrink: 0; display: block; }

.box {
  position: fixed; left: 0; top: 0; width: 0; height: 0;
  pointer-events: none; border-radius: 2px;
  background: rgb(67 133 255 / 0.12);
  box-shadow: inset 0 0 0 2px #337aff;
  opacity: 0; will-change: transform, width, height;
  transition: opacity 0.14s ease, border-radius 0.14s ease, background-color 0.14s ease;
}
.box.on { opacity: 1; }
.box.locked { background: rgb(37 99 235 / 0.2); box-shadow: inset 0 0 0 2px #1d4ed8, 0 0 0 4px rgb(37 99 235 / 0.18); }
.tip {
  position: fixed; left: 0; top: 0; pointer-events: none;
  background: #142039; color: #fff; padding: 3px 8px; border-radius: 6px;
  font: 12px/18px ui-monospace, monospace; white-space: nowrap;
  max-width: min(560px, 90vw); overflow: hidden; text-overflow: ellipsis;
  opacity: 0; will-change: transform; transition: opacity 0.14s ease;
}
.tip.on { opacity: 1; }
.tip span { color: #8b95a7; margin-left: 8px; }

.bar {
  position: fixed; right: 16px; bottom: 16px; pointer-events: auto;
  display: flex; flex-direction: column; align-items: center; gap: 2px;
  padding: 6px; border-radius: 14px; background: var(--paper);
  box-shadow: var(--shadow); user-select: none;
}
.enter { animation: rise 0.2s var(--ease); }
@keyframes rise { from { opacity: 0; transform: translateY(8px) scale(0.97); } }
.grip {
  width: 100%; height: 12px; display: flex; align-items: center; justify-content: center;
  color: var(--muted); opacity: 0.4; cursor: grab; touch-action: none;
}
.grip:hover { opacity: 0.8; }
.grip svg { width: 16px; height: 6px; }
.btn {
  position: relative; width: 36px; height: 36px; border-radius: 9px;
  display: grid; place-items: center; color: var(--muted);
  transition: background-color 0.15s, color 0.15s, transform 0.1s;
}
.btn:hover { background: var(--soft); color: var(--ink); }
.btn:active { transform: scale(0.93); }
.btn.on { background: var(--accent); color: #fff; }
.btn.on:hover { background: #1d4ed8; }
.btn.armed, .btn.danger:hover { color: #ef4444; }
.btn.armed { background: rgb(239 68 68 / 0.12); }
.btn[data-tip]::before {
  content: attr(data-tip); position: absolute; right: calc(100% + 10px); top: 50%;
  transform: translateY(-50%); white-space: nowrap; font-size: 11px; line-height: 16px;
  padding: 4px 8px; border-radius: 6px; background: var(--ink); color: var(--paper);
  opacity: 0; pointer-events: none; transition: opacity 0.12s;
}
.btn[data-tip]:hover::before { opacity: 1; }
.count {
  position: absolute; top: -3px; right: -3px; min-width: 16px; height: 16px; padding: 0 4px;
  border-radius: 8px; background: var(--accent); color: #fff; font-size: 10px; font-weight: 700;
  display: flex; align-items: center; justify-content: center; line-height: 1;
}
.btn.on .count { background: #fff; color: var(--accent); }
.sep { width: 20px; height: 1px; background: var(--line); margin: 3px 0; }

.card {
  position: fixed; pointer-events: auto; background: var(--paper);
  border: 1px solid var(--line); border-radius: 12px; box-shadow: var(--shadow);
}
.pop { animation: pop 0.16s var(--ease); }
@keyframes pop { from { opacity: 0; transform: translateY(4px) scale(0.97); } }
.popup { width: 360px; max-width: calc(100vw - 16px); padding: 14px; }
.head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
.tag {
  min-width: 0; padding: 1px 8px; border-radius: 5px; background: var(--soft); color: var(--muted);
  font: 11px/18px ui-monospace, monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.x { width: 26px; height: 26px; border-radius: 6px; display: grid; place-items: center; color: var(--muted); flex: none; }
.x:hover { background: var(--soft); color: var(--ink); }
.x svg { width: 15px; height: 15px; }
textarea {
  display: block; width: 100%; min-height: 84px; resize: vertical; margin: 0;
  border: 1px solid var(--line); border-radius: 8px; background: var(--soft); color: var(--ink);
  font: inherit; padding: 9px 11px; outline: none; transition: border-color 0.15s, box-shadow 0.15s;
}
textarea:focus { border-color: var(--accent); box-shadow: 0 0 0 3px rgb(37 99 235 / 0.16); }
textarea::placeholder { color: var(--muted); }
.actions { display: flex; align-items: center; justify-content: flex-end; gap: 8px; margin-top: 10px; }
.hint { margin-right: auto; color: var(--muted); font-size: 11px; }
.primary { height: 30px; padding: 0 14px; border-radius: 7px; background: var(--accent); color: #fff; font-size: 12px; font-weight: 600; }
.primary:hover { background: #1d4ed8; }
.ghost { height: 30px; padding: 0 12px; border-radius: 7px; border: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ghost:hover { color: var(--ink); }

.queue { width: 340px; max-width: calc(100vw - 90px); display: flex; flex-direction: column; overflow: hidden; }
.queue > header {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 10px 10px 10px 14px; border-bottom: 1px solid var(--line); font-weight: 600;
}
.queue > header span { color: var(--muted); font-weight: 400; margin-left: 4px; }
.list { overflow-y: auto; padding: 6px; flex: 1; min-height: 0; }
.item { display: flex; gap: 8px; align-items: flex-start; padding: 8px; border-radius: 8px; cursor: pointer; text-align: left; width: 100%; }
.item:hover { background: var(--soft); }
.num {
  flex: none; width: 20px; height: 20px; margin-top: 1px; border-radius: 50%;
  background: var(--accent); color: #fff; font-size: 11px; font-weight: 700; display: grid; place-items: center;
}
.item.stale .num { background: var(--muted); }
.body { flex: 1; min-width: 0; }
.sel { font: 11px/16px ui-monospace, monospace; color: var(--accent-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.note { margin-top: 2px; white-space: pre-wrap; overflow-wrap: anywhere; }
.note.empty { color: var(--muted); font-style: italic; }
.item .x { margin: -3px -3px 0 0; opacity: 0; }
.item:hover .x, .item:focus-within .x { opacity: 1; }
.none { padding: 24px 12px; text-align: center; color: var(--muted); }
.queue > footer {
  display: flex; flex-direction: column; gap: 3px; padding: 8px 14px;
  border-top: 1px solid var(--line); color: var(--muted); font-size: 11px;
}
.queue > footer .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.link { color: var(--accent-ink); display: inline-flex; align-items: center; gap: 4px; }
.link svg { width: 13px; height: 13px; }
.warn { color: light-dark(#b45309, #fbbf24); }

.mark {
  position: fixed; left: 0; top: 0; pointer-events: auto;
  min-width: 22px; height: 22px; padding: 0 6px; border-radius: 11px;
  background: var(--accent); color: #fff; font: 700 11px/22px system-ui, sans-serif; text-align: center;
  box-shadow: 0 0 0 2px #fff, 0 2px 8px rgb(37 99 235 / 0.45);
  animation: badge 0.22s var(--ease); transition: transform 0.12s var(--ease);
}
.mark:hover { transform: scale(1.12); }
.mark[hidden] { display: none; }
@keyframes badge { from { opacity: 0; transform: scale(0.4); } }
.toast {
  position: fixed; pointer-events: none; padding: 7px 12px; border-radius: 8px;
  background: var(--ink); color: var(--paper); font-size: 12px; font-weight: 500;
  box-shadow: var(--shadow); white-space: nowrap; max-width: 60vw; overflow: hidden; text-overflow: ellipsis;
  animation: pop 0.16s var(--ease);
}
.toast.error { background: #dc2626; color: #fff; }

@media (prefers-reduced-motion: reduce) {
  * { animation: none !important; transition: none !important; }
}
`;
