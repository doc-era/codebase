"use client";

import { useEffect, useState } from "react";
import { Building2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useTranslations } from "next-intl";
import type { Locale } from "@doc-era/i18n";
import { LanguageSelect } from "@/components/i18n/LanguageSelect";
import { Label } from "@/components/ui/label";
import { useDebounce } from "@/hooks/use-debounce";
import {
  Customer,
  useCustomersListQuery,
} from "@/hooks/api/customers/use-customers-list.query";
import { useCustomerPortalAccess } from "@/hooks/api/customers/use-customer-portal-access.query";
import { useCustomerSettingsQuery } from "@/hooks/api/customers/use-customer-settings.query";

export interface ClientSignerSelection {
  customerId: string;
  name: string;
  email: string;
  label?: string;
  /** Only set when chosen; omitted = the API inherits the customer's language. */
  language?: Locale;
}

interface ClientSignerPickerProps {
  organizationId: string;
  /** E-mails already in the signers list (lower-cased). */
  existingEmails: string[];
  /** Customer ids already in the signers list. */
  existingCustomerIds: string[];
  onSelect: (selection: ClientSignerSelection) => void;
}

export function ClientSignerPicker({
  organizationId,
  existingEmails,
  existingCustomerIds,
  onSelect,
}: ClientSignerPickerProps) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Customer | null>(null);
  const debouncedSearch = useDebounce(search, 300);

  const { data, isLoading, isError } = useCustomersListQuery(
    organizationId,
    { search: debouncedSearch || undefined, limit: 20, isActive: true }
  );
  const customers = (data?.data ?? []).filter(
    (c) => !existingCustomerIds.includes(c.id)
  );

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" className="w-full">
            <Building2 className="h-4 w-4 mr-2" />
            {t("signing.sender.dialogs.clientPicker.add")}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[400px] p-0">
          <Command shouldFilter={false}>
            <CommandInput
              placeholder={t("signing.sender.dialogs.clientPicker.search")}
              value={search}
              onValueChange={setSearch}
            />
            <CommandGroup className="max-h-[300px] overflow-auto">
              {customers.map((customer) => (
                <CommandItem
                  key={customer.id}
                  value={customer.id}
                  onSelect={() => {
                    setPicked(customer);
                    setOpen(false);
                  }}
                  className="cursor-pointer"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {customer.name}
                    </p>
                    {customer.email && (
                      <p className="text-xs text-muted-foreground truncate">
                        {customer.email}
                      </p>
                    )}
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
            {isLoading && (
              <p className="p-3 text-sm text-muted-foreground">
                {t("signing.sender.dialogs.clientPicker.loading")}
              </p>
            )}
            {isError && (
              <p className="p-3 text-sm text-destructive">
                {t("signing.sender.dialogs.clientPicker.loadError")}
              </p>
            )}
            {!isLoading && !isError && customers.length === 0 && (
              <CommandEmpty>
                {t("signing.sender.dialogs.clientPicker.empty")}
              </CommandEmpty>
            )}
          </Command>
        </PopoverContent>
      </Popover>

      {picked && (
        <ClientSignerDialog
          key={picked.id}
          organizationId={organizationId}
          customer={picked}
          existingEmails={existingEmails}
          onCancel={() => setPicked(null)}
          onConfirm={(selection) => {
            onSelect(selection);
            setPicked(null);
          }}
        />
      )}
    </>
  );
}

interface ClientSignerDialogProps {
  organizationId: string;
  customer: Customer;
  existingEmails: string[];
  onCancel: () => void;
  onConfirm: (selection: ClientSignerSelection) => void;
}

function ClientSignerDialog({
  organizationId,
  customer,
  existingEmails,
  onCancel,
  onConfirm,
}: ClientSignerDialogProps) {
  const t = useTranslations();
  const { data: access, isLoading } = useCustomerPortalAccess(
    organizationId,
    customer.id
  );
  const { data: settings, isLoading: settingsLoading } =
    useCustomerSettingsQuery(organizationId);
  // An active account fixes the e-mail: signing emails only link to the
  // portal when the signer's e-mail is the account's, and the manifest names
  // the account that signed.
  const accountEmail =
    access?.status === "active" && access.email ? access.email : null;
  // Same rule as the signing emails: active account and portal enabled.
  const hasPortal =
    !!accountEmail && settings?.portalEnabled === true && customer.isActive;
  const suggestedEmail = customer.email ?? "";

  const [typedEmail, setEmail] = useState(suggestedEmail);
  const [emailTouched, setEmailTouched] = useState(false);
  const [label, setLabel] = useState("");
  const [language, setLanguage] = useState<Locale | null>(customer.language ?? null);
  const [error, setError] = useState("");
  const email = accountEmail ?? typedEmail;

  // Prefill once the access status arrives, unless the user already typed.
  useEffect(() => {
    if (!emailTouched) setEmail(suggestedEmail);
  }, [suggestedEmail, emailTouched]);

  const confirm = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError(t("signing.sender.dialogs.signers.invalidEmail"));
      return;
    }
    if (existingEmails.includes(value.toLowerCase())) {
      setError(t("signing.sender.dialogs.signers.duplicateEmail"));
      return;
    }
    onConfirm({
      customerId: customer.id,
      name: customer.name,
      email: value,
      label: label.trim() || undefined,
      ...(language ? { language } : {}),
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t("signing.sender.dialogs.clientPicker.dialogTitle")}
          </DialogTitle>
          <DialogDescription>{customer.name}</DialogDescription>
        </DialogHeader>
        <form onSubmit={confirm}>
          <div className="space-y-4 py-4">
            {hasPortal && (
              <Badge variant="secondary">
                {t("signing.sender.dialogs.clientPicker.portalBadge")}
              </Badge>
            )}
            <div className="space-y-2">
              <Label htmlFor="client-signer-email">
                {t("signing.sender.dialogs.email")}
              </Label>
              <Input
                id="client-signer-email"
                type="email"
                value={email}
                disabled={isLoading || settingsLoading}
                readOnly={!!accountEmail}
                onChange={(e) => {
                  setEmailTouched(true);
                  setEmail(e.target.value);
                  if (error) setError("");
                }}
                required
              />
              {error && <p className="text-sm text-destructive">{error}</p>}
              {accountEmail && (
                <p className="text-xs text-muted-foreground">
                  {t("signing.sender.dialogs.clientPicker.accountEmail")}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                {hasPortal
                  ? t("signing.sender.dialogs.clientPicker.portalLink")
                  : t("signing.sender.dialogs.clientPicker.publicLink")}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="client-signer-label">
                {t("signing.sender.dialogs.signers.roleLabel")}
              </Label>
              <Input
                id="client-signer-label"
                placeholder={t("signing.sender.dialogs.signers.rolePlaceholder")}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                maxLength={255}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="client-signer-language">{t("signing.sender.languageLabel")}</Label>
              <LanguageSelect
                id="client-signer-language"
                value={language}
                onChange={setLanguage}
                defaultOptionLabel={t(
                  customer.language
                    ? "signing.sender.languageCustomerDefault"
                    : "signing.sender.languageDefault"
                )}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCancel}>
              {t("signing.sender.dialogs.cancel")}
            </Button>
            <Button type="submit" disabled={isLoading || settingsLoading}>
              <Plus className="h-4 w-4 mr-2" />
              {t("signing.sender.dialogs.add")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Portal badge for a client already in the signers list. */
export function PortalSignerBadge({
  organizationId,
  customerId,
}: {
  organizationId: string;
  customerId: string;
}) {
  const t = useTranslations();
  const { data } = useCustomerPortalAccess(organizationId, customerId);
  const { data: settings } = useCustomerSettingsQuery(organizationId);
  if (data?.status !== "active" || settings?.portalEnabled !== true) {
    return null;
  }
  return (
    <Badge variant="secondary" className="text-[10px]">
      {t("signing.sender.dialogs.clientPicker.portalBadge")}
    </Badge>
  );
}
