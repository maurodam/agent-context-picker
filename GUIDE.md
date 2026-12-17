# Agent Context Picker

Build a frontend change request from live DOM elements. Select a card and a button, add instructions, then copy everything into your coding assistant. All capture and formatting runs locally. No account, API key or backend is needed.

## Install on Brave

1. Unzip the release into a permanent directory, or build from source below.
2. Open `brave://extensions` and enable **Developer mode**.
3. Choose **Load unpacked** and select the directory containing `manifest.json`. For a local build this is `.output/chrome-mv3`. On macOS press Cmd+Shift+. in the file chooser to show hidden directories.
4. Pin Agent Context Picker. Visit an ordinary HTTP(S) page and click its toolbar icon. The gesture grants access to the current tab, shows the floating bar and starts picking. Repeat after cross-origin navigation. Reload previously open pages after reloading the extension.

Targets desktop Brave and Chromium browsers with MV3 scripting and session storage. Chromium uses `chrome://extensions`. If injection fails, the toolbar icon shows a “!” badge. Browser UI, web stores and other protected pages block injection. File URLs require browser-level file access. Firefox and Safari are untested.

## Workflow

- The floating bar sits in the bottom-right corner and can be dragged by its grip. Controls, top to bottom: pencil (selection on/off), queue, copy all, settings, clear queue (click twice), close. Alt+Shift+P or the toolbar icon shows or hides it. Reassign it at `brave://extensions/shortcuts` or `chrome://extensions/shortcuts` if a browser, operating system or keyboard layout reserves it. On macOS Alt corresponds to Option.
- Hover to inspect: the outline glides between elements and follows scrolling. Click or Enter captures the element and opens a popup for your request. Enter adds it to the queue, Shift+Enter inserts a new line, Escape discards it. After adding, Element, Container and Component modes stop picking. Shift+click keeps picking. ↑ moves to the parent and ↓ to the first child. Escape stops. These navigation keys are fixed and intercepted only while picking.
- Change mode while picking. **Element** uses the target, **Container** its immediate parent, **Multi-select** stays active, and **Component** resolves a host at capture time. The hover outline in Component mode shows the candidate. A warning identifies fallback to the original element.
- Each queued element shows a numbered badge at its top-left corner, matching its position in the queue. The badge follows scrolling and layout changes; click it to edit the request. Elements no longer in the page get no badge.
- Open the queue to review requests in order. Hover a row to locate the original node, click it to edit the request, and use × to remove it. Grey numbers mark snapshots whose node is gone. Each tab retains its own queue through navigation. Capture again to update stale snapshots.
- Choose a **Context mode** without picking again. The last choice persists across tabs and sessions. Existing installations start with Smart and retain their previous Full settings.
  - **Smart** defaults to a route, framework and component hints, a selector and a short HTML sample for agents with repository access. It excludes computed CSS, dimensions and viewport.
  - **Balanced** adds viewport and size when enabled, plus a selection of computed layout, spacing, typography and color values. Redundant defaults are filtered and compatible spacing values are grouped.
  - **Full** uses the original configurable export with complete cleaned markup, page URL and title and the selected CSS mode.
  - Smart and Balanced summarize HTML fragments over 360 and 1,100 characters respectively. They sample up to one or four direct children and mark summaries in the copied markup, including in Raw HTML. These thresholds are not token limits. Select Full for complete markup. All modes preserve privacy filtering.
- **Context options** controls HTML, selector, XPath, parent markup, ancestry, framework, page, viewport and dimensions. Full CSS choices are None, Relevant, All and Matched. Computed values describe the rendered result. Matched rules are accessible CSSOM declarations, which can include overridden rules. They do not reconstruct the cascade.
- **HTML cleanup** controls comments, scripts, handler attributes, generated attributes, extra data, base64, whitespace, hidden elements and SVG interiors over 1,000 characters. In Full mode, turn optimization off for browser-serialized markup with privacy filtering. Prettier formats optimized fragments with whitespace cleanup below the configured size threshold. Parsing errors preserve the cleaned fragment.
- Settings opens the options page. Choose an export format under **Context options**, then use **Copy all** on the bar or **Download** in the queue. Each element carries its request. Markdown is the default. JSON and plain text use the same fields. Raw HTML emits only enabled markup, without metadata or instructions. Its download uses `.html.txt` to avoid accidental execution. Tokens are estimated at four characters per token. Settings supports system, light and dark themes and a configurable warning threshold.
- Oversized output is flagged without clipping. A parent above 15,000 descendants is skipped with a warning. A selected subtree beyond that bound or a serialized snapshot over 3 million characters is rejected. Browser session quotas may be lower across tabs.

## Development

Use Node 24 and npm with the committed lockfile.

```sh
nvm use
npm ci
npm run dev
```

WXT launches a development browser. For Brave use the unpacked production build. Rebuild and reload the extension after changes.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium --no-shell
npm run e2e
npm run zip
```

The unpacked directory is `.output/chrome-mv3`. WXT writes the distributable archive to `.output/agent-context-picker-1.0.0-chrome.zip`.

Vitest uses jsdom. Playwright launches a persistent Chromium context with a disposable profile, loads a temporary build copy and serves `tests/fixture.html` through a local route. That copy alone adds host access for 127.0.0.1 to simulate a user grant. It exercises the real worker, injected toolbar, request popup, clipboard, keyboard navigation and storage. The test writes to the system clipboard. Run against an installed Brave binary on macOS with

```sh
BROWSER_PATH="/Applications/Brave Browser.app/Contents/MacOS/Brave Browser" npm run e2e
```

Manual checks remaining for each browser release include toolbar and shortcut grants, pages with strict clipboard policies, OS keyboard conflicts and restricted pages. For a local manual fixture use `python3 -m http.server 8080 --bind 127.0.0.1 --directory tests` and visit `http://127.0.0.1:8080/fixture.html`. Select Update order and verify the underlying action did not run. Replace the article after stopping and hover its saved selection to check stale-node handling.

## Architecture

WXT builds a Manifest V3 extension in strict TypeScript. See [the contracts](ARCHITECTURE.md).

- `entrypoints/background.ts` routes typed messages, injects on demand, serializes tab mutations and cleans up on tab close. State survives worker suspension.
- `entrypoints/content` owns the closed Shadow DOM toolbar, overlay, request popup and queue, animation frames, scoped listeners and weak references. The outline eases towards its target with frame-rate independent damping and honors reduced motion. Pointer movement never serializes HTML.
- `lib/model.ts` defines preferences, sessions, snapshots and edits. The inspection, paths, framework and privacy modules capture a filtered DOM snapshot with inner and outer HTML, text, attributes, geometry and style data. Only requested fields enter the export.
- `entrypoints/options` (settings) uses React hooks, Zustand, Tailwind CSS v4, Lucide icons and Motion with reduced-motion support. `lib/export.ts` builds text and loads Prettier on demand.

## Privacy and limitations

No telemetry, AI integration or remote storage. Production requests only activeTab, scripting and storage. Preferences including sensitive attribute names persist locally. Captures, parent HTML, computed styles, rules and instructions live in browser session storage, even when excluded from export. Remove snapshots or close the tab to release them. Clear instructions separately. Clipboard and downloaded files are outside extension storage.

Privacy filtering happens before storing snapshots. Form values, checked state, textarea and editable contents, inert template bodies, selected sensitive attributes and page URL queries, credentials and fragments are excluded. Add comma-separated attribute names in Settings **before** capture. Common token patterns are masked. Changes do not sanitize earlier captures. Detection is heuristic. Text, paths, classes, URLs, CSS, scripts and parent or hidden content may still expose private information. Review every export. Page data can contain misleading instructions. The queue displays requests as text. Never execute exported markup without inspection.

Framework detection is optional. Angular development APIs provide direct component evidence. Angular markup, React Fiber and Vue runtime hints can infer host elements. Minification, fragments, production builds or spoofed page data can defeat detection. Component sources and file paths are unavailable. Only the top document is inspected. Iframe interiors, shadow tree interiors, pseudo-elements, container conditions and cross-origin stylesheets have limited or no coverage. Existing page event listeners may run before the picker. Large or deeply nested pages may slow capture. Snapshots reflect one instant.

## Roadmap

Possible extensions include screenshots, annotations, history and collections, source maps, VS Code and MCP integrations, local agent communication, visual comparisons and additional browsers. These are outside this release.

[MIT license](LICENSE)
