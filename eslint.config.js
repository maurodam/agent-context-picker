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
];
