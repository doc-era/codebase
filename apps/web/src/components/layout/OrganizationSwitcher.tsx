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
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between"
        >
          <div className="flex items-center gap-2 truncate">
            <Building2 className="!size-5 shrink-0" />
            <span className="truncate text-base">
              {currentOrganization.name}
            </span>
          </div>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[240px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Buscar organização..." />
          <CommandList>
            <CommandGroup heading="Suas Organizações">
              {organizations.map((org) => (
                <CommandItem
                  key={org.id}
                  onSelect={() => switchOrg(org)}
                  className="cursor-pointer"
                >
                  <Check
                    className={`mr-2 h-4 w-4 ${
                      currentOrganization.id === org.id
                        ? "opacity-100"
                        : "opacity-0"
                    }`}
                  />
                  <span className="flex-1 truncate">{org.name}</span>
                  <Badge variant="secondary" className="ml-2">
                    {getHighestRole(org)}
                  </Badge>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
