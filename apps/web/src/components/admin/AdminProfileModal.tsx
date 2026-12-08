"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/de";
import { dialogClass, dialogTitleClass, inputClass, labelClass } from "@/components/customers/ui";
import { signatureTabClass } from "@/components/settings/signatures/constants";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminProfileQuery } from "@/hooks/api/admin/profile.query";
import { useUpdateAdminProfileMutation } from "@/hooks/api/admin/update-profile.mutation";
import { useChangeAdminPasswordMutation } from "@/hooks/api/admin/change-password.mutation";
import { Loader2 } from "lucide-react";
import { InlineError } from "@/components/de";

interface AdminProfileModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AdminProfileModal({
  open,
  onOpenChange,
}: AdminProfileModalProps) {
  const [activeTab, setActiveTab] = useState("info");

  // Profile info form state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");

  // Password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const {
    data: profile,
    isLoading: isLoadingProfile,
    isError: isProfileError,
    refetch: refetchProfile,
    isRefetching: isRefetchingProfile,
  } = useAdminProfileQuery(open);
  const updateProfileMutation = useUpdateAdminProfileMutation();
  const changePasswordMutation = useChangeAdminPasswordMutation();

  // Initialize form with profile data
  useEffect(() => {
    if (profile) {
      setFirstName(profile.firstName);
      setLastName(profile.lastName);
      setEmail(profile.email);
    }
  }, [profile]);

  // Reset password form when dialog opens/closes
  useEffect(() => {
    if (!open) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordError("");
    }
  }, [open]);

  const handleUpdateProfile = (e: React.FormEvent) => {
    e.preventDefault();

    const updates: Partial<{
      firstName: string;
      lastName: string;
      email: string;
    }> = {};
    if (firstName !== profile?.firstName) updates.firstName = firstName;
    if (lastName !== profile?.lastName) updates.lastName = lastName;
    if (email !== profile?.email) updates.email = email;

    if (Object.keys(updates).length === 0) {
      onOpenChange(false);
      return;
    }

    updateProfileMutation.mutate(updates, {
      onSuccess: () => {
        onOpenChange(false);
      },
    });
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");

    // Validate password confirmation
    if (newPassword !== confirmPassword) {
      setPasswordError("As senhas não coincidem");
      return;
    }

    // Validate password length
    if (newPassword.length < 8) {
      setPasswordError("A nova senha deve ter no mínimo 8 caracteres");
      return;
    }

    changePasswordMutation.mutate(
      {
        currentPassword,
        newPassword,
      },
      {
        onSuccess: () => {
          // Modal will close automatically, admin will be redirected to login
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`${dialogClass} sm:max-w-[500px]`}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>Meu Perfil</DialogTitle>
          <DialogDescription>
            Gerencie suas informações pessoais e segurança da conta
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="flex h-auto w-full gap-1 rounded-de-md bg-de-surface-sunken p-1">
            <TabsTrigger value="info" className={signatureTabClass}>Informações</TabsTrigger>
            <TabsTrigger value="password" className={signatureTabClass}>Senha</TabsTrigger>
          </TabsList>

          <TabsContent value="info" className="space-y-4 mt-4">
            {isLoadingProfile ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-de-ink-muted" />
              </div>
            ) : isProfileError ? (
              <InlineError onRetry={refetchProfile} retrying={isRefetchingProfile}>
                Não foi possível carregar seu perfil.
              </InlineError>
            ) : (
              <form onSubmit={handleUpdateProfile} className="space-y-4">
                <div className="space-y-2">
                  <Label className={labelClass} htmlFor="email">Email</Label>
                  <Input
                    className={inputClass}
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Digite seu email"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label className={labelClass} htmlFor="firstName">Primeiro Nome</Label>
                  <Input
                    className={inputClass}
                    id="firstName"
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Digite seu primeiro nome"
                    required
                    minLength={2}
                    maxLength={100}
                  />
                </div>

                <div className="space-y-2">
                  <Label className={labelClass} htmlFor="lastName">Sobrenome</Label>
                  <Input
                    className={inputClass}
                    id="lastName"
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Digite seu sobrenome"
                    required
                    minLength={2}
                    maxLength={100}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-4">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => onOpenChange(false)}
                    disabled={updateProfileMutation.isPending}
                  >
                    Cancelar
                  </Button>
                  <Button
                    variant="primary"
                    type="submit"
                    disabled={updateProfileMutation.isPending}
                  >
                    {updateProfileMutation.isPending && (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    )}
                    Salvar Alterações
                  </Button>
                </div>
              </form>
            )}
          </TabsContent>

          <TabsContent value="password" className="space-y-4 mt-4">
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="space-y-2">
                <Label className={labelClass} htmlFor="currentPassword">Senha Atual</Label>
                <Input
                  className={inputClass}
                  id="currentPassword"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Digite sua senha atual"
                  required
                  autoComplete="current-password"
                />
              </div>

              <div className="space-y-2">
                <Label className={labelClass} htmlFor="newPassword">Nova Senha</Label>
                <Input
                  className={inputClass}
                  id="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Digite sua nova senha"
                  required
                  minLength={8}
                  autoComplete="new-password"
                />
                <p className="text-xs text-de-ink-muted">
                  Mínimo de 8 caracteres
                </p>
              </div>

              <div className="space-y-2">
                <Label className={labelClass} htmlFor="confirmPassword">Confirmar Nova Senha</Label>
                <Input
                  className={inputClass}
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Digite novamente a nova senha"
                  required
                  minLength={8}
                  autoComplete="new-password"
                />
              </div>

              {passwordError && (
                <p role="alert" className="m-0 text-sm text-de-danger">{passwordError}</p>
              )}

              <div className="rounded-de-md bg-de-surface-sunken p-3">
                <p className="text-sm text-de-ink-muted">
                  <strong>Atenção:</strong> Ao alterar sua senha, você será
                  desconectado e precisará fazer login novamente com a nova
                  senha.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => onOpenChange(false)}
                  disabled={changePasswordMutation.isPending}
                >
                  Cancelar
                </Button>
                <Button
                  variant="primary"
                  type="submit"
                  disabled={changePasswordMutation.isPending}
                >
                  {changePasswordMutation.isPending && (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  )}
                  Alterar Senha
                </Button>
              </div>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
