import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "playwright-report/**",
    "drizzle/**",
    "next-env.d.ts",
  ]),
  ...nextVitals,
  ...nextTs,
  // Disable ESLint formatting rules that conflict with Prettier. MUST be last.
  prettier,
]);

export default eslintConfig;
