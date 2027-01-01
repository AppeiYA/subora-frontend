import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "node_modules", "coverage"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
    },
  },
  {
    // Only services/http/client.ts is allowed to call fetch.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/services/http/client.ts"],
    rules: {
      "no-restricted-globals": [
        "error",
        {
          name: "fetch",
          message: "Only services/http/client.ts may call fetch. Go through a service.",
        },
      ],
      "no-restricted-properties": [
        "error",
        { object: "window", property: "fetch", message: "Only services/http/client.ts may call fetch." },
        { object: "globalThis", property: "fetch", message: "Only services/http/client.ts may call fetch." },
        { object: "self", property: "fetch", message: "Only services/http/client.ts may call fetch." },
      ],
    },
  },
);
