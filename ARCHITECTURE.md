# Agent Context Picker

The action and command toggle a dynamically injected isolated script that renders a floating toolbar, the picker overlay, the request popup and the queue in a closed Shadow DOM. A small main-world probe may inspect runtime component metadata on selection only. Treat its response as untrusted strings.

The isolated script owns the toolbar, overlay, keyboard navigation and weak references. A selection produces a privacy-filtered Snapshot with identity, paths, geometry, page, HTML, style and optional framework evidence, plus the user's request (note). The worker serializes per-tab mutations of Session { items, instructions } into storage.session and returns the new session. Preferences (mode, filtering, CSS, include flags, theme and limits) live in storage.local and are edited on the options page. The document prepares exports locally. No remote transport.

Worker → document: ping, toggle. Document → worker: session, edit, capture, probe, options. Browser sender tab determines capture ownership. Navigation invalidates live references. Tab closure releases snapshots.
