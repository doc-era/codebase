"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, ChevronsUpDown } from "lucide-react";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { useOrganization } from "@/contexts/OrganizationContext";
import { usePermissionSetName, type PermissionSetSystemKey } from "@/lib/permission-sets";

type Organization = {
  id: string;
  name: string;
  joinedAt: string;
  permissionSets: Array<{
    id: string;
    name: string;
    systemKey?: PermissionSetSystemKey | null;
    permissions: string[];
  }>;
};

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials = parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2);
  return initials.toUpperCase();
}

export function OrganizationSwitcher() {
  const t = useTranslations();
  const permissionSetName = usePermissionSetName();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { organizations, currentOrganization, setCurrentOrganization } =
    useOrganization();

  const switchOrg = (org: Organization) => {
    setCurrentOrganization(org);
    setOpen(false);
    // Redireciona para o dashboard da nova organização
    router.push(`/dashboard/${org.id}`);
  };

  if (!currentOrganization) {
    return null;
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t("org.shell.switcher.current", { name: currentOrganization.name })}
          className="flex w-full items-center gap-2 rounded-de-md border border-de-border bg-de-surface-sunken p-2 text-left font-de-sans text-de-ink transition-colors hover:bg-de-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring group-data-[state=collapsed]:justify-center group-data-[state=collapsed]:border-transparent group-data-[state=collapsed]:bg-transparent group-data-[state=collapsed]:p-1"
        >
          <span className="grid size-6 shrink-0 place-items-center rounded-de-sm bg-de-ink font-de-display text-[11px] font-bold text-de-surface">
            {getInitials(currentOrganization.name)}
          </span>
          <span className="flex min-w-0 flex-1 flex-col group-data-[state=collapsed]:hidden">
            <span className="truncate text-[13px] leading-[18px] font-medium">
              {currentOrganization.name}
            </span>
            <span className="truncate text-xs leading-4 text-de-ink-subtle">
              {currentOrganization.permissionSets[0] && permissionSetName(currentOrganization.permissionSets[0])}
            </span>
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-de-ink-muted group-data-[state=collapsed]:hidden" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[280px] p-0" align="start">
        <Command>
          <CommandInput placeholder={t("org.shell.switcher.searchPlaceholder")} className="h-10" />
          <CommandList>
            <CommandGroup heading={t("org.shell.switcher.heading")}>
              {organizations.map((org) => (
                <CommandItem
                  key={org.id}
                  onSelect={() => switchOrg(org)}
                  className="cursor-pointer gap-2 py-3"
                >
                  <Check
                    className={`h-4 w-4 shrink-0 ${
                      currentOrganization.id === org.id
                        ? "opacity-100"
                        : "opacity-0"
                    }`}
                  />
                  <div className="flex flex-1 items-center justify-between gap-2 min-w-0">
                    <span className="truncate font-medium">{org.name}</span>
                    <Badge variant="secondary" className="shrink-0 text-xs">
                      {permissionSetName(org.permissionSets[0])}
                    </Badge>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
