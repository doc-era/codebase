"use client";

import { useState } from "react";
import { SignatureFlowType, SignaturePosition } from "@/types/signature";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Plus, X, ChevronUp, ChevronDown, CheckCircle2, Mail, UserPlus } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { ClientSignerPicker, PortalSignerBadge } from "./ClientSignerPicker";
import { useTranslations } from "next-intl";
import type { Locale } from "@doc-era/i18n";
import { LanguageSelect } from "@/components/i18n/LanguageSelect";

// Color palette for signers
const SIGNER_COLORS = [
  '#3B82F6', // blue
  '#10B981', // green
  '#F59E0B', // amber
  '#EF4444', // red
  '#8B5CF6', // purple
  '#EC4899', // pink
  '#06B6D4', // cyan
  '#F97316', // orange
];

const getSignerColor = (index: number) => SIGNER_COLORS[index % SIGNER_COLORS.length];

export interface SignerInput {
  userId?: string;
  /** Client of the organization signing as an external signer. */
  customerId?: string;
  email: string;
  name: string;
  isExternal: boolean;
  order: number;
  label?: string;
  /** Omitted = the signer inherits the customer's / organization's language. */
  language?: Locale;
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
  organizationId: string;
}

export function SignersManager({
  signers,
  onChange,
  flowType,
  members,
  organizationId,
}: SignersManagerProps) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [externalUserLanguage, setExternalUserLanguage] = useState<Locale | null>(null);
  const [externalDialogOpen, setExternalDialogOpen] = useState(false);
  const [externalUserName, setExternalUserName] = useState("");
  const [externalUserEmail, setExternalUserEmail] = useState("");
  const [externalUserLabel, setExternalUserLabel] = useState("");
  const [emailError, setEmailError] = useState("");
  const [selectedMemberForLabel, setSelectedMemberForLabel] = useState<Member | null>(null);
  const [internalUserLabel, setInternalUserLabel] = useState("");

  const getInitials = (name: string) => {
    const parts = name.split(" ");
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const addSigner = (member: Member) => {
    // Set selected member and show label input
    setSelectedMemberForLabel(member);
    setInternalUserLabel("");
    setOpen(false);
  };

  const confirmInternalSignerWithLabel = () => {
    if (!selectedMemberForLabel) return;
    
    const newSigner: SignerInput = {
      userId: selectedMemberForLabel.user.id,
      email: selectedMemberForLabel.user.email,
      name: `${selectedMemberForLabel.user.firstName} ${selectedMemberForLabel.user.lastName}`,
      isExternal: false,
      order: signers.length,
      label: internalUserLabel.trim() || undefined,
    };
    onChange([...signers, newSigner]);
    setSelectedMemberForLabel(null);
    setInternalUserLabel("");
  };

  const cancelInternalSigner = () => {
    setSelectedMemberForLabel(null);
    setInternalUserLabel("");
  };

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const handleAddExternalUser = (e: React.FormEvent) => {
    e.preventDefault();
    // The dialog is portaled, but React still bubbles submit through the component
    // tree to the parent signature-request form, which would submit it (#106).
    e.stopPropagation();
    setEmailError("");

    // Validate email format
    if (!validateEmail(externalUserEmail)) {
      setEmailError(t("signing.sender.dialogs.signers.invalidEmail"));
      return;
    }

    // Check for duplicates
    const isDuplicate = signers.some(
      (s) => s.email.toLowerCase() === externalUserEmail.toLowerCase()
    );
    if (isDuplicate) {
      setEmailError(t("signing.sender.dialogs.signers.duplicateEmail"));
      return;
    }

    // Add external signer
    const newSigner: SignerInput = {
      email: externalUserEmail,
      name: externalUserName,
      isExternal: true,
      order: signers.length,
      label: externalUserLabel.trim() || undefined,
      ...(externalUserLanguage ? { language: externalUserLanguage } : {}),
    };
    onChange([...signers, newSigner]);

    // Reset form and close dialog
    setExternalUserName("");
    setExternalUserEmail("");
    setExternalUserLabel("");
    setExternalUserLanguage(null);
    setEmailError("");
    setExternalDialogOpen(false);
  };

  const handleOpenExternalDialog = () => {
    setExternalUserName("");
    setExternalUserEmail("");
    setExternalUserLabel("");
    setExternalUserLanguage(null);
    setEmailError("");
    setExternalDialogOpen(true);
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
            key={`${signer.userId || signer.customerId || signer.email}-${index}`}
            className="flex items-center gap-2 p-3 border rounded-md bg-card"
          >
            <Avatar className="h-8 w-8">
              <AvatarFallback className="text-xs">
                {signer.isExternal ? (
                  <Mail className="h-4 w-4" />
                ) : (
                  getInitials(signer.name)
                )}
              </AvatarFallback>
            </Avatar>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                {flowType === SignatureFlowType.SEQUENTIAL && (
                  <span className="text-xs font-medium text-muted-foreground">
                    #{index + 1}
                  </span>
                )}
                {/* Color badge */}
                <div
                  className="w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: getSignerColor(index) }}
                  title={t("signing.sender.dialogs.signers.colorTitle")}
                />
              </div>
              <p className="font-medium truncate text-sm">
                {signer.name}
                {signer.label && (
                  <span className="text-muted-foreground font-normal">
                    {" "}({signer.label})
                  </span>
                )}
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {signer.email}
              </p>
              {signer.customerId && (
                <OrganizationPermissionGuard permission="customers.read">
                  <PortalSignerBadge
                    organizationId={organizationId}
                    customerId={signer.customerId}
                  />
                </OrganizationPermissionGuard>
              )}
            </div>

            {/* Position indicator */}
            {signer.signaturePosition && (
              <div className="flex items-center gap-1 text-de-success">
                <CheckCircle2 className="h-4 w-4" />
                <span className="text-xs">
                  {t("signing.sender.dialogs.signers.pageShort", {
                    page: signer.signaturePosition.pageNumber,
                  })}
                </span>
              </div>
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
            {t("signing.sender.dialogs.signers.empty")}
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
            {t("signing.sender.dialogs.signers.addMember")}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[400px] p-0">
          <Command>
            <CommandInput
              placeholder={t("signing.sender.dialogs.signers.searchMember")}
            />
            <CommandEmpty>
              {t("signing.sender.dialogs.signers.noMember")}
            </CommandEmpty>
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

      <OrganizationPermissionGuard permission="customers.read">
        <ClientSignerPicker
          organizationId={organizationId}
          existingEmails={signers.map((s) => s.email.toLowerCase())}
          existingCustomerIds={signers
            .map((s) => s.customerId)
            .filter((id): id is string => !!id)}
          onSelect={(client) =>
            onChange([
              ...signers,
              {
                customerId: client.customerId,
                email: client.email,
                name: client.name,
                isExternal: true,
                order: signers.length,
                label: client.label,
                ...(client.language ? { language: client.language } : {}),
              },
            ])
          }
        />
      </OrganizationPermissionGuard>

      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={handleOpenExternalDialog}
      >
        <UserPlus className="h-4 w-4 mr-2" />
        {t("signing.sender.dialogs.signers.addExternal")}
      </Button>

      {flowType === SignatureFlowType.SEQUENTIAL && signers.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {t("signing.sender.dialogs.signers.orderHint")}
        </p>
      )}

      {/* Internal User Label Dialog */}
      {selectedMemberForLabel && (
        <Dialog open={!!selectedMemberForLabel} onOpenChange={(open) => !open && cancelInternalSigner()}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("signing.sender.dialogs.signers.roleTitle")}</DialogTitle>
              <DialogDescription>
                {t("signing.sender.dialogs.signers.roleDescription", {
                  name: `${selectedMemberForLabel.user.firstName} ${selectedMemberForLabel.user.lastName}`,
                })}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="internal-label">
                  {t("signing.sender.dialogs.signers.roleLabel")}
                </Label>
                <Input
                  id="internal-label"
                  placeholder={t("signing.sender.dialogs.signers.rolePlaceholder")}
                  value={internalUserLabel}
                  onChange={(e) => setInternalUserLabel(e.target.value)}
                  maxLength={255}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      confirmInternalSignerWithLabel();
                    }
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  {t("signing.sender.dialogs.signers.roleHint")}
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={cancelInternalSigner}
              >
                {t("signing.sender.dialogs.cancel")}
              </Button>
              <Button type="button" onClick={confirmInternalSignerWithLabel}>
                {t("signing.sender.dialogs.add")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* External User Dialog */}
      <Dialog open={externalDialogOpen} onOpenChange={setExternalDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("signing.sender.dialogs.signers.addExternal")}</DialogTitle>
            <DialogDescription>
              {t("signing.sender.dialogs.signers.externalDescription")}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddExternalUser}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="external-name">
                  {t("signing.sender.dialogs.signers.fullName")}
                </Label>
                <Input
                  id="external-name"
                  placeholder={t("signing.sender.dialogs.signers.fullNamePlaceholder")}
                  value={externalUserName}
                  onChange={(e) => setExternalUserName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="external-email">
                  {t("signing.sender.dialogs.email")}
                </Label>
                <Input
                  id="external-email"
                  type="email"
                  placeholder={t("signing.sender.dialogs.signers.emailPlaceholder")}
                  value={externalUserEmail}
                  onChange={(e) => {
                    setExternalUserEmail(e.target.value);
                    if (emailError) setEmailError("");
                  }}
                  required
                />
                {emailError && (
                  <p className="text-sm text-destructive">{emailError}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="external-label">
                  {t("signing.sender.dialogs.signers.roleLabel")}
                </Label>
                <Input
                  id="external-label"
                  placeholder={t("signing.sender.dialogs.signers.rolePlaceholder")}
                  value={externalUserLabel}
                  onChange={(e) => setExternalUserLabel(e.target.value)}
                  maxLength={255}
                />
                <p className="text-xs text-muted-foreground">
                  {t("signing.sender.dialogs.signers.roleHint")}
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="external-language">{t("signing.sender.languageLabel")}</Label>
                <LanguageSelect
                  id="external-language"
                  value={externalUserLanguage}
                  onChange={setExternalUserLanguage}
                  defaultOptionLabel={t("signing.sender.languageDefault")}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setExternalDialogOpen(false)}
              >
                {t("signing.sender.dialogs.cancel")}
              </Button>
              <Button type="submit">{t("signing.sender.dialogs.add")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
