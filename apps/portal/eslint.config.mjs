import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";
import i18next from "eslint-plugin-i18next";

// Files whose user-facing text already comes from @doc-era/i18n catalogs. Add a
// path here when an area is migrated (see documentation/i18n.md).
const MIGRATED_I18N_DIRS = [
  "src/i18n/**",
  "src/components/language-menu.tsx",
  "src/app/(auth)/**",
  "src/app/nao-encontrado/**",
  "src/app/global-error.tsx",
  "src/app/api/**",
  "src/middleware.ts",
  "src/components/set-password-form.tsx",
  "src/components/portal-header.tsx",
  "src/components/auth-shell.tsx",
  "src/components/portal-footer.tsx",
  "src/components/password-input.tsx",
  "src/components/request-upload.tsx",
  "src/components/providers.tsx",
  "src/lib/api.ts",
  "src/lib/format.ts",
  "src/lib/dates.ts",
  "src/hooks/use-portal-tasks.ts",
  "src/hooks/use-portal-requests.ts",
  "src/app/(app)/inicio/**",
  "src/app/(app)/documentos/**",
  "src/app/(app)/tarefas/**",
  "src/app/(app)/solicitacoes/**",
  "src/app/(app)/assinaturas/**",
  "src/components/biometric-step.tsx",
  "src/components/signature-pad.tsx",
  "src/components/pdf-viewer.tsx",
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
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
];

export default eslintConfig;
