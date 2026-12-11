// Shared ESLint flat config for Kinlore TypeScript packages.
import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export const base = tseslint.config(
  { ignores: ["dist/", "generated/", "gen/", "**/routeTree.gen.ts"] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ["*.js", "*.config.ts"] },
      },
      globals: { ...globals.node },
    },
  },
  { files: ["**/*.js"], extends: [tseslint.configs.disableTypeChecked] },
);

export const react = tseslint.config(...base, reactHooks.configs.flat.recommended, {
  languageOptions: { globals: { ...globals.browser } },
});

export default base;
