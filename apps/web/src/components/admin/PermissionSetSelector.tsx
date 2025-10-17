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

type PermissionSet = {
  id: string;
  name: string;
  description: string;
  isActive?: boolean;
  permissions?: { id: string }[];
};

interface PermissionSetSelectorProps {
  permissionSets: PermissionSet[];
  selectedSetIds: string[];
  onChange: (selectedIds: string[]) => void;
}

export function PermissionSetSelector({
  permissionSets,
  selectedSetIds,
  onChange,
}: PermissionSetSelectorProps) {
  const [open, setOpen] = useState(false);

  const selectedSets = permissionSets.filter((set) =>
    selectedSetIds.includes(set.id)
  );

  const availableSets = permissionSets.filter(
    (set) => !selectedSetIds.includes(set.id)
  );

  const toggleSet = (setId: string) => {
    if (selectedSetIds.includes(setId)) {
      onChange(selectedSetIds.filter((id) => id !== setId));
    } else {
      onChange([...selectedSetIds, setId]);
    }
  };

  const removeSet = (setId: string) => {
    onChange(selectedSetIds.filter((id) => id !== setId));
  };

  const getPermissionCount = (set: PermissionSet) => {
    return set.permissions?.length || 0;
  };

  return (
    <div className="space-y-4">
      {/* Selected Permission Sets */}
      {selectedSets.length > 0 && (
        <div className="space-y-2">
          <div className="text-sm font-medium">
            Conjuntos de Permissões Atribuídos ({selectedSets.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {selectedSets.map((set) => (
              <Badge key={set.id} variant="secondary" className="pr-1">
                <span className="mr-2">{set.name}</span>
                <span className="text-xs text-muted-foreground mr-2">
                  ({getPermissionCount(set)} permissões)
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-4 w-4 p-0 hover:bg-transparent"
                  onClick={() => removeSet(set.id)}
                >
                  <X className="h-3 w-3" />
                </Button>
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Add Permission Set */}
      <div className="space-y-2">
        <div className="text-sm font-medium">
          Adicionar Conjunto de Permissões
        </div>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className="w-full justify-between"
            >
              <span className="text-muted-foreground">
                Selecionar conjunto de permissões...
              </span>
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-full p-0">
            <Command>
              <CommandInput placeholder="Buscar conjunto de permissões..." />
              <CommandEmpty>Nenhum conjunto encontrado.</CommandEmpty>
              <CommandGroup className="max-h-64 overflow-auto">
                {availableSets.map((set) => (
                  <CommandItem
                    key={set.id}
                    value={`${set.name} ${set.description}`}
                    onSelect={() => {
                      toggleSet(set.id);
                      setOpen(false);
                    }}
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        selectedSetIds.includes(set.id)
                          ? "opacity-100"
                          : "opacity-0"
                      )}
                    />
                    <div className="flex flex-col flex-1">
                      <span className="text-sm font-medium">{set.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {set.description}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {getPermissionCount(set)} permissões
                      </span>
                    </div>
                    {set.isActive === false && (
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
        {availableSets.length === 0 && selectedSets.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Todos os conjuntos de permissões já estão atribuídos
          </p>
        )}
      </div>
    </div>
  );
}
