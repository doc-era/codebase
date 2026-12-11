"use client";

import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { useOrganizationPermissionSetsQuery } from "@/hooks/api/organizations/use-organization-permission-sets.query";
import { usePermissionSetDescription, usePermissionSetName } from "@/lib/permission-sets";
import { useInviteUserMutation } from "@/hooks/api/organizations/use-invite-user.mutation";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { InlineError } from "@/components/de";

const createSchema = (t: Translate) =>
  z.object({
    email: z.string().email(t("org.members.inviteDialog.emailInvalid")),
    permissionSetId: z.string().min(1, t("org.members.inviteDialog.permissionSetRequired")),
  });

type FormData = z.infer<ReturnType<typeof createSchema>>;

interface ApiError {
  response?: {
    data?: {
      message?: string;
    };
  };
  message: string;
}

type InviteMemberDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  onSuccess?: () => void;
};

export function InviteMemberDialog({
  open,
  onOpenChange,
  orgId,
  onSuccess,
}: InviteMemberDialogProps) {
  const t = useTranslations();
  const schema = useMemo(() => createSchema(t), [t]);
  const {
    data: permissionSets,
    isLoading: isLoadingPermissionSets,
    isError: permissionSetsFailed,
    refetch: refetchPermissionSets,
    isRefetching: isRefetchingPermissionSets,
  } = useOrganizationPermissionSetsQuery(orgId, open);
  const permissionSetName = usePermissionSetName();
  const permissionSetDescription = usePermissionSetDescription();

  const inviteMutation = useInviteUserMutation(orgId);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: "",
      permissionSetId: "",
    },
  });

  const selectedPermissionSetId = watch("permissionSetId");

  useEffect(() => {
    if (!open) {
      reset();
      inviteMutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const onSubmit = (data: FormData) => {
    inviteMutation.mutate(data, {
      onSuccess: () => {
        onSuccess?.();
        onOpenChange(false);
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("org.members.inviteButton")}</DialogTitle>
          <DialogDescription>
            {t("org.members.inviteDialog.description")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {inviteMutation.error && (
            <Alert variant="destructive">
              <AlertDescription>
                {(inviteMutation.error as ApiError)?.response?.data?.message ||
                  inviteMutation.error.message}
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="email">{t("org.members.emailLabel")}</Label>
            <Input
              id="email"
              type="email"
              placeholder={t("org.members.inviteDialog.emailPlaceholder")}
              {...register("email")}
            />
            {errors.email && (
              <p className="text-sm text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="permissionSet">{t("org.members.inviteDialog.permissionSet")}</Label>
            {isLoadingPermissionSets ? (
              <div className="flex items-center justify-center py-2">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            ) : permissionSetsFailed && !permissionSets ? (
              <InlineError onRetry={() => refetchPermissionSets()} retrying={isRefetchingPermissionSets}>
                {t("org.members.permissionSetsLoadError")}
              </InlineError>
            ) : (
              <Select
                value={selectedPermissionSetId}
                onValueChange={(value) => setValue("permissionSetId", value)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={t("org.members.inviteDialog.selectPlaceholder")} />
                </SelectTrigger>
                <SelectContent>
                  {permissionSets?.map((set) => (
                    <SelectItem key={set.id} value={set.id}>
                      <div className="flex flex-col">
                        <span className="font-medium">{permissionSetName(set)}</span>
                        <span className="text-xs text-muted-foreground">
                          {permissionSetDescription(set)}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {errors.permissionSetId && (
              <p className="text-sm text-destructive">
                {errors.permissionSetId.message}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={inviteMutation.isPending}
            >
              {t("org.members.inviteDialog.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={inviteMutation.isPending || isLoadingPermissionSets}
            >
              {inviteMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t("org.members.inviteDialog.sending")}
                </>
              ) : (
                t("org.members.inviteDialog.submit")
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
