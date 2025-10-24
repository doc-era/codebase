"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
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

type Organization = {
  id: string;
  name: string;
  joinedAt: string;
  permissionSets: Array<{
    id: string;
    name: string;
    permissions: string[];
  }>;
};

function getHighestRole(org: Organization): string {
  // Verifica permission sets da org para determinar o role mais alto
  const hasOwner = org.permissionSets.some((set) => set.name === "Owner");
  if (hasOwner) return "Owner";

  const hasAdmin = org.permissionSets.some((set) => set.name === "Admin");
  if (hasAdmin) return "Admin";

  return "Member";
}

export function OrganizationSwitcher() {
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
        <Button
          variant="ghost"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between gap-2 px-2 py-2 h-auto min-h-[3.5rem] hover:bg-accent group-data-[state=collapsed]:min-h-[3rem]"
        >
          <div className="flex items-center gap-2 truncate min-w-0 group-data-[state=collapsed]:justify-center group-data-[state=collapsed]:w-full">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground group-data-[state=collapsed]:h-8 group-data-[state=collapsed]:w-8">
              <Building2 className="h-5 w-5 group-data-[state=collapsed]:h-4 group-data-[state=collapsed]:w-4" />
            </div>
            <div className="flex flex-col items-start truncate min-w-0 group-data-[state=collapsed]:hidden">
              <span className="truncate text-sm font-semibold w-full text-left">
                {currentOrganization.name}
              </span>
              <span className="text-xs text-muted-foreground font-medium">
                {getHighestRole(currentOrganization)}
              </span>
            </div>
          </div>
          <ChevronsUpDown className="ml-auto h-4 w-4 shrink-0 opacity-50 group-data-[state=collapsed]:hidden" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[280px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Buscar organização..." className="h-10" />
          <CommandList>
            <CommandGroup heading="Suas Organizações">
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
                      {getHighestRole(org)}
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
