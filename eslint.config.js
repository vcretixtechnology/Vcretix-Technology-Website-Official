import js from "@eslint/js";
import globals from "globals";
export default [
  {
    ignores: [
      "test-results/**",
      "playwright-report/**",
      "reports/**",
      "node_modules/**",
    ],
  },
  js.configs.recommended,
  {
    files: ["**/*.js", "**/*.mjs"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: {
      "no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", caughtErrors: "none" },
      ],
    },
  },
];
