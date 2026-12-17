# Agent Context Picker

The action and command open a window-scoped side panel (or a detached extension window bound to a tab) and toggle a dynamically injected isolated script. A small main-world probe may inspect runtime component metadata on selection only. Treat its response as untrusted strings.

The isolated script owns the overlay, keyboard navigation and weak references. A selection produces a privacy-filtered Snapshot with identity, paths, geometry, page, HTML, style and optional framework evidence. The worker serializes per-tab mutations of Session { items, active, instructions } into storage.session. Preferences (mode, filtering, CSS, include flags, theme and limits) live in storage.local. Panels observe storage and prepare exports locally. No remote transport.

Panel → worker: toggle, focus, edit. Worker → document: ping, toggle, focus. Document → worker: active, capture, probe. Browser sender tab determines capture ownership. Navigation invalidates live references. Tab closure releases snapshots.
