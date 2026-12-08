"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { cn } from "@/lib/utils";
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
import { Avatar, Badge, Button } from "@/components/de";
import { labelClass } from "@/components/customers/ui";

type Admin = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
};

interface AdminSelectorProps {
  admins: Admin[];
  selectedAdminIds: string[];
  onChange: (selectedIds: string[]) => void;
}

export function AdminSelector({
  admins,
  selectedAdminIds,
  onChange,
}: AdminSelectorProps) {
  const [open, setOpen] = useState(false);

  const selectedAdmins = admins.filter((admin) =>
    selectedAdminIds.includes(admin.id)
  );

  const availableAdmins = admins.filter(
    (admin) => !selectedAdminIds.includes(admin.id)
  );

  const toggleAdmin = (adminId: string) => {
    if (selectedAdminIds.includes(adminId)) {
      onChange(selectedAdminIds.filter((id) => id !== adminId));
    } else {
      onChange([...selectedAdminIds, adminId]);
    }
  };

  const removeAdmin = (adminId: string) => {
    onChange(selectedAdminIds.filter((id) => id !== adminId));
  };

  const getInitials = (admin: Admin) => {
    return `${admin.firstName[0]}${admin.lastName[0]}`.toUpperCase();
  };

  return (
    <div className="flex flex-col gap-4 font-de-sans text-sm text-de-ink">
      {/* Selected Admins */}
      {selectedAdmins.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className={labelClass}>Administradores Atribuídos ({selectedAdmins.length})</span>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {selectedAdmins.map((admin) => (
              <li
                key={admin.id}
                className="inline-flex h-8 items-center gap-1.5 rounded-de-sm bg-de-surface-sunken pr-1 pl-1 text-[13px]"
              >
                <Avatar initials={getInitials(admin)} className="size-6 text-[10px]" />
                <span className="font-medium">
                  {admin.firstName} {admin.lastName}
                </span>
                <button
                  type="button"
                  aria-label={`Remover ${admin.firstName} ${admin.lastName}`}
                  className="grid size-5 place-items-center rounded-de-xs text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
                  onClick={() => removeAdmin(admin.id)}
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Add Admin */}
      <div className="flex flex-col gap-2">
        <span className={labelClass}>Adicionar Administrador</span>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button role="combobox" aria-expanded={open} className="w-full justify-between font-normal">
              <span className="text-de-ink-muted">Selecionar administrador...</span>
              <ChevronsUpDown className="opacity-50" aria-hidden="true" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-full p-0 font-de-sans">
            <Command>
              <CommandInput placeholder="Buscar administrador..." />
              <CommandEmpty>Nenhum administrador encontrado.</CommandEmpty>
              <CommandGroup className="max-h-64 overflow-auto">
                {availableAdmins.map((admin) => (
                  <CommandItem
                    key={admin.id}
                    value={`${admin.firstName} ${admin.lastName} ${admin.email}`}
                    onSelect={() => {
                      toggleAdmin(admin.id);
                      setOpen(false);
                    }}
                  >
                    <Check
                      className={cn(
                        "mr-2 size-4",
                        selectedAdminIds.includes(admin.id) ? "opacity-100" : "opacity-0"
                      )}
                    />
                    <div className="flex flex-1 items-center gap-2">
                      <Avatar initials={getInitials(admin)} className="size-6 text-[10px]" />
                      <div className="flex flex-col">
                        <span className="text-sm">
                          {admin.firstName} {admin.lastName}
                        </span>
                        <span className="text-xs text-de-ink-muted">{admin.email}</span>
                      </div>
                    </div>
                    {!admin.isActive && <Badge className="ml-2">Inativo</Badge>}
                  </CommandItem>
                ))}
              </CommandGroup>
            </Command>
          </PopoverContent>
        </Popover>
        {availableAdmins.length === 0 && selectedAdmins.length > 0 && (
          <p className="m-0 text-xs text-de-ink-muted">Todos os administradores já estão atribuídos a este conjunto</p>
        )}
      </div>
    </div>
  );
}
