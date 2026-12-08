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
import { Badge, Button } from "@/components/de";
import { labelClass } from "@/components/customers/ui";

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
    <div className="flex flex-col gap-4 font-de-sans text-sm text-de-ink">
      {/* Selected Permission Sets */}
      {selectedSets.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className={labelClass}>Conjuntos de Permissões Atribuídos ({selectedSets.length})</span>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {selectedSets.map((set) => (
              <li
                key={set.id}
                className="inline-flex h-7 items-center gap-1.5 rounded-de-sm bg-de-surface-sunken pr-1 pl-2.5 text-[13px]"
              >
                <span className="font-medium">{set.name}</span>
                <span className="text-xs text-de-ink-muted">({getPermissionCount(set)} permissões)</span>
                <button
                  type="button"
                  aria-label={`Remover ${set.name}`}
                  className="grid size-5 place-items-center rounded-de-xs text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
                  onClick={() => removeSet(set.id)}
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Add Permission Set */}
      <div className="flex flex-col gap-2">
        <span className={labelClass}>Adicionar Conjunto de Permissões</span>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button role="combobox" aria-expanded={open} className="w-full justify-between font-normal">
              <span className="text-de-ink-muted">Selecionar conjunto de permissões...</span>
              <ChevronsUpDown className="opacity-50" aria-hidden="true" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-full p-0 font-de-sans">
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
                        "mr-2 size-4",
                        selectedSetIds.includes(set.id) ? "opacity-100" : "opacity-0"
                      )}
                    />
                    <div className="flex flex-1 flex-col">
                      <span className="text-sm font-medium">{set.name}</span>
                      <span className="text-xs text-de-ink-muted">{set.description}</span>
                      <span className="text-xs text-de-ink-subtle">{getPermissionCount(set)} permissões</span>
                    </div>
                    {set.isActive === false && <Badge className="ml-2">Inativo</Badge>}
                  </CommandItem>
                ))}
              </CommandGroup>
            </Command>
          </PopoverContent>
        </Popover>
        {availableSets.length === 0 && selectedSets.length > 0 && (
          <p className="m-0 text-xs text-de-ink-muted">Todos os conjuntos de permissões já estão atribuídos</p>
        )}
      </div>
    </div>
  );
}
