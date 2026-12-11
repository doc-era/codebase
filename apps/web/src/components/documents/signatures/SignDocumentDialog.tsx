"use client";

import { useEffect, useMemo } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2, FileSignature, FileKey, Shield } from "lucide-react";
import { format } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { InlineError } from "@/components/de";
import { useSignDocumentMutation } from "@/hooks/api/signatures/use-sign-document.mutation";
import { useCertificatesQuery } from "@/hooks/api/certificates/use-certificates.query";
import { toast } from "sonner";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";

function makeSignDocumentSchema(t: Translate) {
  return z
    .object({
      email: z.string().email(t("signing.sender.dialogs.sign.validation.email")),
      password: z
        .string()
        .min(1, t("signing.sender.dialogs.sign.validation.passwordRequired")),
      authenticationMethod: z.enum(["email_password", "certificate"]),
      certificateId: z.string().optional(),
    })
    .refine(
      (data) => {
        if (data.authenticationMethod === "certificate" && !data.certificateId) {
          return false;
        }
        return true;
      },
      {
        message: t("signing.sender.dialogs.sign.validation.certificateRequired"),
        path: ["certificateId"],
      }
    );
}

type SignDocumentFormData = z.infer<ReturnType<typeof makeSignDocumentSchema>>;

interface SignDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  signatureRequestId: string;
  signerId: string;
  documentName: string;
}

export function SignDocumentDialog({
  open,
  onOpenChange,
  organizationId,
  signatureRequestId,
  signerId,
  documentName,
}: SignDocumentDialogProps) {
  const t = useTranslations();
  const signDocumentSchema = useMemo(() => makeSignDocumentSchema(t), [t]);
  const dateLocale = useDateFnsLocale();
  const signMutation = useSignDocumentMutation({
    organizationId,
    signatureRequestId,
    signerId,
  });

  const {
    data: certificates,
    isLoading: isLoadingCertificates,
    isError: certificatesFailed,
    refetch: refetchCertificates,
    isRefetching: isRefetchingCertificates,
  } = useCertificatesQuery();

  const validCertificates = certificates?.filter((cert) => cert.isValid) || [];

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
    control,
  } = useForm<SignDocumentFormData>({
    resolver: zodResolver(signDocumentSchema),
    defaultValues: {
      email: "",
      password: "",
      authenticationMethod: "email_password",
      certificateId: undefined,
    },
  });

  const authenticationMethod = watch("authenticationMethod");

  // Prefill the logged-in user's email when the dialog opens
  const currentUserEmail = useCurrentUser()?.email;
  useEffect(() => {
    if (open && currentUserEmail) {
      setValue("email", currentUserEmail);
    }
  }, [open, currentUserEmail, setValue]);

  const onSubmit = async (data: SignDocumentFormData) => {
    try {
      await signMutation.mutateAsync({
        email: data.email,
        password: data.password,
        authenticationMethod: data.authenticationMethod,
        certificateId: data.certificateId,
      });
      toast.success(
        data.authenticationMethod === "certificate"
          ? t("signing.sender.dialogs.sign.toasts.signedCertificate")
          : t("signing.sender.dialogs.sign.toasts.signed")
      );
      onOpenChange(false);
      reset();
    } catch (error) {
      console.error("Failed to sign document:", error);
    }
  };

  const handleClose = () => {
    if (!signMutation.isPending) {
      onOpenChange(false);
      reset();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSignature className="h-5 w-5" />
            {t("signing.sender.dialogs.sign.title")}
          </DialogTitle>
          <DialogDescription>
            {t("signing.sender.dialogs.sign.description", {
              name: documentName,
            })}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Authentication Method Selection */}
          <div className="space-y-3">
            <Label>{t("signing.sender.dialogs.sign.methodLabel")}</Label>
            <Controller
              name="authenticationMethod"
              control={control}
              render={({ field }) => (
                <RadioGroup
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={signMutation.isPending}
                  className="space-y-2"
                >
                  <div className="flex items-start space-x-3 rounded-lg border p-4 hover:bg-accent">
                    <RadioGroupItem
                      value="email_password"
                      id="email_password"
                    />
                    <div className="flex-1">
                      <Label
                        htmlFor="email_password"
                        className="flex items-center gap-2 cursor-pointer"
                      >
                        <Shield className="h-4 w-4" />
                        {t("signing.sender.dialogs.sign.electronic")}
                      </Label>
                      <p className="text-sm text-muted-foreground mt-1">
                        {t("signing.sender.dialogs.sign.electronicHint")}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-3 rounded-lg border p-4 hover:bg-accent">
                    <RadioGroupItem value="certificate" id="certificate" />
                    <div className="flex-1">
                      <Label
                        htmlFor="certificate"
                        className="flex items-center gap-2 cursor-pointer"
                      >
                        <FileKey className="h-4 w-4" />
                        {t("signing.sender.dialogs.sign.certificate")}
                      </Label>
                      <p className="text-sm text-muted-foreground mt-1">
                        {t("signing.sender.dialogs.sign.certificateHint")}
                      </p>
                    </div>
                  </div>
                </RadioGroup>
              )}
            />
          </div>

          {/* Certificate Selection (only if certificate method is selected) */}
          {authenticationMethod === "certificate" && (
            <div className="space-y-2">
              <Label htmlFor="certificateId">
                {t("signing.sender.dialogs.sign.certificateLabel")}
              </Label>
              {isLoadingCertificates ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  <span className="ml-2 text-sm text-muted-foreground">
                    {t("signing.sender.dialogs.sign.loadingCertificates")}
                  </span>
                </div>
              ) : certificatesFailed && !certificates ? (
                <InlineError onRetry={refetchCertificates} retrying={isRefetchingCertificates}>
                  {t("signing.sender.dialogs.sign.certificatesError")}
                </InlineError>
              ) : validCertificates.length === 0 ? (
                <Alert>
                  <FileKey className="h-4 w-4" />
                  <AlertDescription>
                    {t("signing.sender.dialogs.sign.noCertificates")}
                    <br />
                    <a
                      href={`/dashboard/${organizationId}/settings/certificates`}
                      className="underline text-primary"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {t("signing.sender.dialogs.sign.addCertificate")}
                    </a>
                  </AlertDescription>
                </Alert>
              ) : (
                <Controller
                  name="certificateId"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={signMutation.isPending}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue
                          placeholder={t(
                            "signing.sender.dialogs.sign.certificatePlaceholder"
                          )}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {validCertificates.map((cert) => (
                          <SelectItem key={cert.id} value={cert.id}>
                            <div className="flex flex-col">
                              <span className="font-medium">
                                {cert.metadata?.certificateType
                                  ? `${cert.metadata.certificateType} - `
                                  : ""}
                                {cert.name || cert.subjectName.split(":")[0]}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {t("signing.sender.dialogs.sign.validUntil", {
                                  date: format(
                                    new Date(cert.validUntil),
                                    "P",
                                    {
                                      locale: dateLocale,
                                    }
                                  ),
                                })}
                              </span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              )}
              {errors.certificateId && (
                <p className="text-sm text-destructive">
                  {errors.certificateId.message}
                </p>
              )}
            </div>
          )}

          {/* Email Field (read-only) */}
          <div className="space-y-2">
            <Label htmlFor="email">{t("signing.sender.dialogs.email")}</Label>
            <Input
              id="email"
              type="email"
              {...register("email")}
              placeholder={t("signing.sender.dialogs.sign.emailPlaceholder")}
              disabled={signMutation.isPending}
              readOnly
            />
            {errors.email && (
              <p className="text-sm text-destructive">{errors.email.message}</p>
            )}
          </div>

          {/* Password Field (always required for security) */}
          <div className="space-y-2">
            <Label htmlFor="password">
              {t("signing.sender.dialogs.sign.passwordLabel")}
            </Label>
            <Input
              id="password"
              type="password"
              {...register("password")}
              placeholder={t("signing.sender.dialogs.sign.passwordPlaceholder")}
              disabled={signMutation.isPending}
            />
            <p className="text-xs text-muted-foreground">
              {t("signing.sender.dialogs.sign.passwordHint")}
            </p>
            {errors.password && (
              <p className="text-sm text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          {signMutation.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                {t("signing.sender.dialogs.sign.submitError")}
              </AlertDescription>
            </Alert>
          )}

          <Alert>
            <AlertDescription className="text-sm">
              {t("signing.sender.dialogs.sign.disclaimer")}
            </AlertDescription>
          </Alert>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={signMutation.isPending}
            >
              {t("signing.sender.dialogs.cancel")}
            </Button>
            <Button type="submit" disabled={signMutation.isPending}>
              {signMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {t("signing.sender.dialogs.sign.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
