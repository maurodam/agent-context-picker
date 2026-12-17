import { defineConfig } from "wxt";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  vite: () => ({ plugins: [tailwind()] }),
  manifest: {
    name: "Agent Context Picker",
    description:
      "Select webpage elements and copy structured frontend context for coding assistants.",
    content_security_policy: {
      extension_pages:
        "default-src 'self'; script-src 'self'; object-src 'none'; connect-src 'none'; style-src 'self' 'unsafe-inline'; frame-src 'none'; base-uri 'none'",
    },
    permissions: ["activeTab", "scripting", "storage", "sidePanel"],
    action: { default_title: "Toggle Agent Context Picker" },
    commands: {
      "toggle-picker": {
        suggested_key: { default: "Alt+Shift+P" },
        description: "Toggle Agent Context Picker",
      },
    },
  },
});
