// ESLint 10 "flat config". typescript-eslint's recommendedTypeChecked rules need type information,
// so we point the parser at a tsconfig that covers src + tests (tsconfig.eslint.json).
import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/", "node_modules/", "drizzle/", "coverage/"] },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { project: "./tsconfig.eslint.json", tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // Unhandled promises are the #1 way an async Node service fails silently.
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      // Fastify plugins and BullMQ processors are async by contract even when they have nothing to await.
      "@typescript-eslint/require-await": "off",
    },
  },
  { files: ["*.js", "*.config.ts"], ...tseslint.configs.disableTypeChecked },
);
