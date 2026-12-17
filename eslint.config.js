import js from "@eslint/js";
import ts from "typescript-eslint";
export default [
  {
    ignores: [
      ".wxt/**",
      "release/**",
      ".output/**",
      "test-results/**",
      "playwright-report/**",
    ],
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  { rules: { "no-empty": ["error", { allowEmptyCatch: true }] } },
  {
    // Node script that also runs code inside the browser page and worker.
    files: ["scripts/**/*.mjs"],
    languageOptions: {
      globals: Object.fromEntries(
        [
          "URL",
          "addEventListener",
          "chrome",
          "console",
          "document",
          "navigator",
        ].map((name) => [name, "readonly"]),
      ),
    },
  },
];
