"use client";

import { useState } from "react";
import { SignatureFlowType, SignaturePosition } from "@/types/signature";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Plus, X, ChevronUp, ChevronDown, MapPin } from "lucide-react";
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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export interface SignerInput {
  userId?: string;
  email: string;
  name: string;
  isExternal: boolean;
  order: number;
  signaturePosition?: SignaturePosition;
}

interface Member {
  id: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
}

interface SignersManagerProps {
  signers: SignerInput[];
  onChange: (signers: SignerInput[]) => void;
  flowType: SignatureFlowType;
  members: Member[];
  onPositionSignature?: (index: number) => void;
}

export function SignersManager({
  signers,
  onChange,
  flowType,
  members,
  onPositionSignature,
}: SignersManagerProps) {
  const [open, setOpen] = useState(false);

  const getInitials = (name: string) => {
    const parts = name.split(" ");
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const addSigner = (member: Member) => {
    const newSigner: SignerInput = {
      userId: member.user.id,
      email: member.user.email,
      name: `${member.user.firstName} ${member.user.lastName}`,
      isExternal: false,
      order: signers.length,
    };
    onChange([...signers, newSigner]);
    setOpen(false);
  };

  const removeSigner = (index: number) => {
    const newSigners = signers.filter((_, i) => i !== index);
    // Reorder signers
    const reorderedSigners = newSigners.map((signer, i) => ({
      ...signer,
      order: i,
    }));
    onChange(reorderedSigners);
  };

  const moveSignerUp = (index: number) => {
    if (index === 0) return;
    const newSigners = [...signers];
    [newSigners[index - 1], newSigners[index]] = [
      newSigners[index],
      newSigners[index - 1],
    ];
    const reorderedSigners = newSigners.map((signer, i) => ({
      ...signer,
      order: i,
    }));
    onChange(reorderedSigners);
  };

  const moveSignerDown = (index: number) => {
    if (index === signers.length - 1) return;
    const newSigners = [...signers];
    [newSigners[index], newSigners[index + 1]] = [
      newSigners[index + 1],
      newSigners[index],
    ];
    const reorderedSigners = newSigners.map((signer, i) => ({
      ...signer,
      order: i,
    }));
    onChange(reorderedSigners);
  };

  const availableMembers = members.filter(
    (member) => !signers.some((s) => s.userId === member.user.id)
  );

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {signers.map((signer, index) => (
          <div
            key={`${signer.userId || signer.email}-${index}`}
            className="flex items-center gap-2 p-3 border rounded-md bg-card"
          >
            <Avatar className="h-8 w-8">
              <AvatarFallback className="text-xs">
                {getInitials(signer.name)}
              </AvatarFallback>
            </Avatar>

            <div className="flex-1 min-w-0">
              {flowType === SignatureFlowType.SEQUENTIAL && (
                <span className="text-xs font-medium text-muted-foreground">
                  #{index + 1}
                </span>
              )}
              <p className="font-medium truncate text-sm">{signer.name}</p>
              <p className="text-xs text-muted-foreground truncate">
                {signer.email}
              </p>
            </div>

            {onPositionSignature && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant={signer.signaturePosition ? "default" : "outline"}
                      size="sm"
                      onClick={() => onPositionSignature(index)}
                      className="h-7 w-7 p-0"
                    >
                      <MapPin className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>
                      {signer.signaturePosition
                        ? `Posicionada na página ${signer.signaturePosition.pageNumber}`
                        : "Posicionar assinatura"}
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}

            {flowType === SignatureFlowType.SEQUENTIAL &&
              signers.length > 1 && (
                <div className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => moveSignerUp(index)}
                    disabled={index === 0}
                    className="h-7 w-7 p-0"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => moveSignerDown(index)}
                    disabled={index === signers.length - 1}
                    className="h-7 w-7 p-0"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </div>
              )}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => removeSigner(index)}
              className="h-7 w-7 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ))}

        {signers.length === 0 && (
          <div className="text-center py-6 text-sm text-muted-foreground border rounded-md border-dashed">
            Nenhum assinante adicionado ainda
          </div>
        )}
      </div>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={availableMembers.length === 0}
          >
            <Plus className="h-4 w-4 mr-2" />
            Adicionar Assinante
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[400px] p-0">
          <Command>
            <CommandInput placeholder="Buscar membro..." />
            <CommandEmpty>Nenhum membro encontrado.</CommandEmpty>
            <CommandGroup className="max-h-[300px] overflow-auto">
              {availableMembers.map((member) => (
                <CommandItem
                  key={member.id}
                  onSelect={() => addSigner(member)}
                  className="cursor-pointer"
                >
                  <Avatar className="h-6 w-6 mr-2">
                    <AvatarFallback className="text-xs">
                      {getInitials(
                        `${member.user.firstName} ${member.user.lastName}`
                      )}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {member.user.firstName} {member.user.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {member.user.email}
                    </p>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </Command>
        </PopoverContent>
      </Popover>

      {flowType === SignatureFlowType.SEQUENTIAL && signers.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Os assinantes irão assinar na ordem indicada. Use as setas para
          reordenar.
        </p>
      )}
    </div>
  );
}
