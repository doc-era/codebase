"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@doc-era/i18n";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useProfileQuery, type UserProfile } from "@/hooks/api/auth/profile.query";
import { useUpdateProfileMutation } from "@/hooks/api/auth/update-profile.mutation";
import { useChangePasswordMutation } from "@/hooks/api/auth/change-password.mutation";
import { Loader2 } from "lucide-react";
import { InlineError } from "@/components/de";
import { maskDocument, isValidCPF, formatCPF } from "@/lib/validators/document";
import { LanguageSelect } from "@/components/i18n/LanguageSelect";
import { setLocaleCookie } from "@/i18n/locale-cookie";

interface ProfileModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProfileModal({ open, onOpenChange }: ProfileModalProps) {
  const t = useTranslations();
  const router = useRouter();
  const queryClient = useQueryClient();
  const currentLocale = useLocale();
  const [activeTab, setActiveTab] = useState("info");

  // Profile info form state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [cpf, setCpf] = useState("");
  const [cpfError, setCpfError] = useState("");
  const [language, setLanguage] = useState<Locale>(currentLocale);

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
  } = useProfileQuery(open);
  const updateProfileMutation = useUpdateProfileMutation();
  const changePasswordMutation = useChangePasswordMutation();

  // Initialize form with profile data
  useEffect(() => {
    if (profile) {
      setFirstName(profile.firstName);
      setLastName(profile.lastName);
      setPhone(profile.phone || "");
      setCpf(profile.cpf ? formatCPF(profile.cpf) : "");
      // An API older than the language column returns no `language`.
      setLanguage(profile.language ?? currentLocale);
      setCpfError("");
    }
  }, [profile, currentLocale]);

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
    setCpfError("");

    // Validate CPF if provided
    if (cpf && cpf.trim() !== "") {
      if (!isValidCPF(cpf)) {
        setCpfError(t("org.profile.cpfInvalid"));
        return;
      }
    }

    const updates: Partial<{
      firstName: string;
      lastName: string;
      phone: string;
      cpf: string;
      language: Locale;
    }> = {};
    if (firstName !== profile?.firstName) updates.firstName = firstName;
    if (lastName !== profile?.lastName) updates.lastName = lastName;
    if (phone !== (profile?.phone || "")) updates.phone = phone;

    const currentCpf = profile?.cpf ? formatCPF(profile.cpf) : "";
    if (cpf !== currentCpf) {
      updates.cpf = cpf || "";
    }

    // Only when the API knows the field (an older one rejects unknown fields).
    if (profile && profile.language !== undefined && language !== profile.language) updates.language = language;

    if (Object.keys(updates).length === 0) {
      onOpenChange(false);
      return;
    }

    updateProfileMutation.mutate(updates, {
      onSuccess: (saved) => {
        onOpenChange(false);
        // Re-render the app in the new language (the root layout reads the cookie).
        if (saved.language && saved.language !== currentLocale) {
          // Cache the saved language first: ProfileLocaleSync must not see the
          // old one during the refresh and write it back to the cookie.
          queryClient.setQueryData<UserProfile>(["profile"], (old) => (old ? { ...old, ...saved } : old));
          setLocaleCookie(saved.language);
          router.refresh();
        }
      },
    });
  };

  const handleCpfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const maskedValue = maskDocument(e.target.value);
    setCpf(maskedValue);
    setCpfError("");
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");

    // Validate password confirmation
    if (newPassword !== confirmPassword) {
      setPasswordError(t("org.profile.passwordMismatch"));
      return;
    }

    // Validate password length
    if (newPassword.length < 8) {
      setPasswordError(t("org.profile.passwordTooShort"));
      return;
    }

    changePasswordMutation.mutate(
      {
        currentPassword,
        newPassword,
      },
      {
        onSuccess: () => {
          // Modal will close automatically, user will be redirected to login
        },
      }
    );
  };

  const passwordWarning = t.rich("org.profile.passwordWarning", { strong: (chunks) => <strong>{chunks}</strong> });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{t("org.profile.title")}</DialogTitle>
          <DialogDescription>
            {t("org.profile.description")}
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="info">{t("org.profile.tabInfo")}</TabsTrigger>
            <TabsTrigger value="password">{t("org.profile.tabPassword")}</TabsTrigger>
          </TabsList>

          <TabsContent value="info" className="space-y-4 mt-4">
            {isLoadingProfile ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : isProfileError ? (
              <InlineError onRetry={refetchProfile} retrying={isRefetchingProfile}>
                {t("org.profile.loadError")}
              </InlineError>
            ) : (
              <form onSubmit={handleUpdateProfile} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">{t("org.profile.email")}</Label>
                  <Input
                    id="email"
                    type="email"
                    value={profile?.email || ""}
                    disabled
                    className="bg-muted"
                  />
                  <p className="text-xs text-muted-foreground">
                    {t("org.profile.emailHint")}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="firstName">{t("org.profile.firstName")}</Label>
                  <Input
                    id="firstName"
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder={t("org.profile.firstNamePlaceholder")}
                    required
                    minLength={2}
                    maxLength={100}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="lastName">{t("org.profile.lastName")}</Label>
                  <Input
                    id="lastName"
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder={t("org.profile.lastNamePlaceholder")}
                    required
                    minLength={2}
                    maxLength={100}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">{t("org.profile.phone")}</Label>
                  <Input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t("org.profile.phonePlaceholder")}
                    pattern="^[+]?[1-9][\d]{0,15}$"
                  />
                  <p className="text-xs text-muted-foreground">
                    {t("org.profile.phoneHint")}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="cpf">{t("org.profile.cpf")}</Label>
                  <Input
                    id="cpf"
                    type="text"
                    value={cpf}
                    onChange={handleCpfChange}
                    placeholder={t("org.profile.cpfPlaceholder")}
                    maxLength={14}
                  />
                  {cpfError && (
                    <p className="text-xs text-destructive">{cpfError}</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {t("org.profile.cpfHint")}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="language">{t("settings.profile.language")}</Label>
                  <LanguageSelect
                    id="language"
                    value={language}
                    onChange={setLanguage}
                    className="max-w-none"
                  />
                  <p className="text-xs text-muted-foreground">
                    {t("settings.profile.languageHint")}
                  </p>
                </div>

                <div className="flex justify-end gap-2 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                    disabled={updateProfileMutation.isPending}
                  >
                    {t("org.profile.cancel")}
                  </Button>
                  <Button
                    type="submit"
                    disabled={updateProfileMutation.isPending}
                  >
                    {updateProfileMutation.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    {t("org.profile.save")}
                  </Button>
                </div>
              </form>
            )}
          </TabsContent>

          <TabsContent value="password" className="space-y-4 mt-4">
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="currentPassword">{t("org.profile.currentPassword")}</Label>
                <Input
                  id="currentPassword"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={t("org.profile.currentPasswordPlaceholder")}
                  required
                  autoComplete="current-password"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="newPassword">{t("org.profile.newPassword")}</Label>
                <Input
                  id="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t("org.profile.newPasswordPlaceholder")}
                  required
                  minLength={8}
                  autoComplete="new-password"
                />
                <p className="text-xs text-muted-foreground">
                  {t("org.profile.newPasswordHint")}
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">{t("org.profile.confirmPassword")}</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t("org.profile.confirmPasswordPlaceholder")}
                  required
                  minLength={8}
                  autoComplete="new-password"
                />
              </div>

              {passwordError && (
                <p className="text-sm text-destructive">{passwordError}</p>
              )}

              <div className="rounded-lg bg-muted p-3">
                <p className="text-sm text-muted-foreground">
                  {passwordWarning}
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={changePasswordMutation.isPending}
                >
                  {t("org.profile.cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={changePasswordMutation.isPending}
                >
                  {changePasswordMutation.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {t("org.profile.changePassword")}
                </Button>
              </div>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
