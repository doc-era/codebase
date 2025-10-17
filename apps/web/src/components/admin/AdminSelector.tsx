"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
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
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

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
    <div className="space-y-4">
      {/* Selected Admins */}
      {selectedAdmins.length > 0 && (
        <div className="space-y-2">
          <div className="text-sm font-medium">
            Administradores Atribuídos ({selectedAdmins.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {selectedAdmins.map((admin) => (
              <Badge key={admin.id} variant="secondary" className="pr-1">
                <Avatar className="h-4 w-4 mr-2">
                  <AvatarFallback className="text-xs">
                    {getInitials(admin)}
                  </AvatarFallback>
                </Avatar>
                <span>
                  {admin.firstName} {admin.lastName}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-4 w-4 p-0 ml-2 hover:bg-transparent"
                  onClick={() => removeAdmin(admin.id)}
                >
                  <X className="h-3 w-3" />
                </Button>
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Add Admin */}
      <div className="space-y-2">
        <div className="text-sm font-medium">Adicionar Administrador</div>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className="w-full justify-between"
            >
              <span className="text-muted-foreground">
                Selecionar administrador...
              </span>
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-full p-0">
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
                        "mr-2 h-4 w-4",
                        selectedAdminIds.includes(admin.id)
                          ? "opacity-100"
                          : "opacity-0"
                      )}
                    />
                    <div className="flex items-center gap-2 flex-1">
                      <Avatar className="h-6 w-6">
                        <AvatarFallback className="text-xs">
                          {getInitials(admin)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col">
                        <span className="text-sm">
                          {admin.firstName} {admin.lastName}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {admin.email}
                        </span>
                      </div>
                    </div>
                    {!admin.isActive && (
                      <Badge variant="outline" className="ml-2">
                        Inativo
                      </Badge>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            </Command>
          </PopoverContent>
        </Popover>
        {availableAdmins.length === 0 && selectedAdmins.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Todos os administradores já estão atribuídos a este conjunto
          </p>
        )}
      </div>
    </div>
  );
}
