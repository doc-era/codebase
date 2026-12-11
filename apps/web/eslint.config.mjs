import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";
import i18next from "eslint-plugin-i18next";

// Files whose user-facing text already comes from @doc-era/i18n catalogs. Add a
// path here when an area is migrated (see documentation/i18n.md).
const MIGRATED_I18N_DIRS = [
  "src/components/i18n/**",
  "src/i18n/**",
  "src/app/sign/**",
  "src/components/external-signature/**",
  "src/components/settings/signatures/**",
  "src/app/validate/**",
  "src/app/download/**",
  "src/app/biometric-verification/**",
  "src/components/validation/**",
  "src/components/biometric-verification/**",
  "src/app/auth/**",
  "src/components/auth/**",
  "src/app/invitations/**",
  "src/components/dashboard/home/OnboardingPanel.tsx",
  "src/app/not-found.tsx",
  "src/app/page.tsx",
  "src/components/landing/**",
  "src/components/public/**",
  "src/app/global-error.tsx",
  "src/app/dashboard/page.tsx",
  "src/components/de/**",
  "src/components/ui/dialog.tsx",
  "src/components/ui/sheet.tsx",
  "src/components/ui/breadcrumb.tsx",
  "src/components/ui/date-picker.tsx",
  "src/components/documents/explorer/**",
  "src/components/documents/preview/**",
  "src/components/documents/search/**",
  "src/app/dashboard/[[]orgId]/documents/**",
];

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
    ],
  },
  {
    files: MIGRATED_I18N_DIRS,
    ...i18next.configs["flat/recommended"],
  },
  {
    files: MIGRATED_I18N_DIRS,
    rules: {
      "i18next/no-literal-string": [
        "error",
        {
          mode: "jsx-only",
          // With only `include`, every other attribute (className, type, key,
          // href, data-*, ...) is skipped: only these user-facing ones are checked.
          "jsx-attributes": {
            include: ["placeholder", "title", "aria-label", "alt", "label"],
          },
        },
      ],
    },
  },
  {
    // react-hook-form's `{...register("field")}` is code, not text, but the
    // plugin reads its literal argument as a string. Setting `callees.exclude`
    // replaces the plugin's defaults, so they are repeated here.
    files: ["src/app/auth/**", "src/components/auth/**"],
    rules: {
      "i18next/no-literal-string": [
        "error",
        {
          mode: "jsx-only",
          "jsx-attributes": {
            include: ["placeholder", "title", "aria-label", "alt", "label"],
          },
          callees: {
            exclude: [
              "i18n(ext)?",
              "t",
              "require",
              "addEventListener",
              "removeEventListener",
              "postMessage",
              "getElementById",
              "dispatch",
              "commit",
              "includes",
              "indexOf",
              "endsWith",
              "startsWith",
              "register",
            ],
          },
        },
      ],
    },
  },
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
];

export default eslintConfig;
