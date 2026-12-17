# Agent Context Picker

Select elements on a live web page and copy their HTML, selectors and optional CSS into a prompt for your coding assistant. Everything runs locally, with no account or API key.

## Install in Chrome or Brave

With Node.js 24 and npm installed, build the extension from source.

```sh
git clone https://github.com/maurodam/agent-context-picker.git
cd agent-context-picker
npm ci
npm run build
```

1. Open `chrome://extensions` or `brave://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select `.output/chrome-mv3` inside the project. On macOS, press **Cmd + Shift + .** to show hidden folders.
3. Pin **Agent Context Picker** to the browser toolbar. Keep the build folder in place.

## Use it

1. Open a web page and click the **Agent Context Picker** toolbar icon.
2. Click an element to capture it. Use **Shift + click** to keep selecting, then **Esc** to stop.
3. Choose **Smart** for a short HTML sample, **Balanced** for layout and styles, or **Full** for complete cleaned markup.
4. Add an instruction such as “Align this button with the card title.” Click **Copy Context**, review the output for sensitive data, then paste it into your coding assistant.

[Full guide](GUIDE.md) · [Architecture](ARCHITECTURE.md) · [MIT license](LICENSE)
