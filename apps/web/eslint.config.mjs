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
  "src/components/dashboard/home/**",
  "src/app/dashboard/[[]orgId]/page.tsx",
  "src/components/dashboard/ImportantDatesCalendar.tsx",
  "src/components/subscription/PagesProcessedCard.tsx",
  "src/components/subscription/StorageUsageCard.tsx",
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
  "src/components/documents/documents/**",
  "src/components/documents/DocumentDetailsPanel/VersionHistorySection.tsx",
  "src/components/documents/DocumentDetailsPanel/VersionItem.tsx",
  "src/components/documents/DocumentDetailsPanel/DeleteVersionDialog.tsx",
  "src/components/documents/DocumentDetailsPanel/DocumentTypesSection.tsx",
  "src/components/documents/DocumentDetailsPanel/SignatureSection.tsx",
  "src/hooks/api/storage/**",
  "src/components/documents/dates/**",
  "src/components/documents/DocumentDetailsPanel/ImportantDatesSection.tsx",
  "src/hooks/api/documents/dates/**",
  "src/hooks/api/documents/date-notifications/**",
  "src/hooks/api/documents/suggested-dates/**",
  "src/components/documents/comments/**",
  "src/components/documents/document-types/**",
  "src/components/settings/catalogs/**",
  "src/app/dashboard/[[]orgId]/settings/catalogs/**",
  "src/hooks/api/documents/comments/**",
  "src/hooks/api/documents/document-types/**",
  "src/components/workflows/approvals/**",
  "src/components/workflows/policies/**",
  "src/components/workflows/roles/**",
  "src/components/workflows/WorkflowsFeatureGate.tsx",
  "src/hooks/api/workflows/policies/**",
  "src/hooks/api/workflows/roles/**",
  "src/hooks/api/workflows/approvals/**",
  "src/app/dashboard/[[]orgId]/approvals/**",
  "src/components/documents/DocumentDetailsPanel/VersionApprovalSheet.tsx",
  "src/components/documents/DocumentDetailsPanel/VersionApprovals.tsx",
  "src/hooks/api/documents/use-create-document.mutation.tsx",
  "src/hooks/api/documents/use-delete-document.mutation.tsx",
  "src/hooks/api/documents/use-delete-version.mutation.tsx",
  "src/hooks/api/documents/use-move-document.mutation.tsx",
  "src/hooks/api/documents/use-update-document.mutation.tsx",
  "src/hooks/api/documents/use-upload-version.mutation.tsx",
  "src/hooks/api/documents/use-folder-upload.ts",
  "src/utils/folder-upload-helpers.ts",
  "src/components/documents/folders/**",
  "src/components/documents/departments/AssignDepartmentsDialog.tsx",
  "src/components/trash/**",
  "src/app/dashboard/[[]orgId]/trash/**",
  "src/hooks/api/documents/trash/**",
  "src/hooks/api/documents/use-create-folder.mutation.tsx",
  "src/hooks/api/documents/use-update-folder.mutation.tsx",
  "src/hooks/api/documents/use-delete-folder.mutation.tsx",
  "src/hooks/api/documents/use-move-folder.mutation.tsx",
  "src/components/documents/signatures/**",
  "src/components/documents/DocumentDetailsPanel/ViewSignaturesDialog.tsx",
  "src/components/signatures/**",
  "src/components/settings/SignatureSettings.tsx",
  "src/app/dashboard/[[]orgId]/signatures/**",
  "src/hooks/api/signatures/use-*.mutation.tsx",
  "src/hooks/api/signatures/use-*.query.tsx",
  "src/app/dashboard/[[]orgId]/layout.tsx",
  "src/components/layout/**",
  "src/components/profile/**",
  "src/hooks/api/auth/update-profile.mutation.tsx",
  "src/hooks/api/auth/change-password.mutation.tsx",
  "src/app/dashboard/[[]orgId]/notifications/**",
  "src/components/notifications/**",
  "src/lib/notifications.ts",
  "src/hooks/api/notifications/**",
  "src/components/subscription/TrialExpiredBanner.tsx",
  "src/components/subscription/SubscriptionBlockedModal.tsx",
  "src/components/customers/ui.tsx",
  "src/app/dashboard/[[]orgId]/customers/page.tsx",
  "src/app/dashboard/[[]orgId]/customers/[[]customerId]/**",
  "src/components/customers/customer-columns.tsx",
  "src/components/customers/customer-filters.tsx",
  "src/components/customers/CreateCustomerDialog.tsx",
  "src/components/customers/DeleteCustomerDialog.tsx",
  "src/components/customers/FolderTemplateEditor.tsx",
  "src/components/customers/CustomerDetailsPanel/index.tsx",
  "src/components/customers/CustomerDetailsPanel/EmptyState.tsx",
  "src/components/customers/CustomerDetailsPanel/CustomerHeader.tsx",
  "src/components/customers/CustomerDetailsPanel/CustomerBasicInfoSection.tsx",
  "src/components/customers/CustomerDetailsPanel/CustomerMetadataSection.tsx",
  "src/components/customers/CustomerDetailsPanel/CustomerMetadataFields/**",
  "src/components/settings/customer-fields/**",
  "src/hooks/api/customers/use-create-customer.mutation.tsx",
  "src/hooks/api/customers/use-update-customer.mutation.tsx",
  "src/hooks/api/customers/use-delete-customer.mutation.tsx",
  "src/hooks/api/customers/use-create-customer-field.mutation.tsx",
  "src/hooks/api/customers/use-update-customer-field.mutation.tsx",
  "src/hooks/api/customers/use-delete-customer-field.mutation.tsx",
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
    files: [
      "src/app/auth/**",
      "src/components/auth/**",
      "src/components/documents/documents/**",
      "src/components/documents/folders/**",
      "src/components/documents/signatures/**",
      "src/components/customers/CreateCustomerDialog.tsx",
      "src/components/settings/customer-fields/**",
    ],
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
