import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "coverage", "eslint.config.js"] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      globals: globals.browser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      // Game state uses records keyed by id; deleting by key is the normal operation.
      "@typescript-eslint/no-dynamic-delete": "off",
    },
  },
  {
    files: ["sim/**"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["src/**/*.tsx"],
    ...reactHooks.configs.flat.recommended,
  },
  {
    // The engine is pure TypeScript: it runs in tests and the bot simulation unchanged.
    files: ["src/engine/**", "src/content/**"],
    languageOptions: { globals: {} },
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            "react",
            "react-dom",
            "dexie",
            "../gm/*",
            "../tv/*",
            "../dev/*",
            "../storage/*",
          ],
        },
      ],
    },
  },
);
