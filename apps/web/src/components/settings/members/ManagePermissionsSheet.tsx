"use client";

import { useState, useEffect } from "react";
import { Loader2, Shield } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { InlineError } from "@/components/de";
import { useOrganizationPermissionSetsQuery } from "@/hooks/api/organizations/use-organization-permission-sets.query";
import { usePermissionSetDescription, usePermissionSetName } from "@/lib/permission-sets";
import { useUpdateMemberPermissionSetsMutation } from "@/hooks/api/organizations/use-update-member-permission-sets.mutation";

type Member = {
  id: string;
  user: {
    firstName: string;
    lastName: string;
    email: string;
  };
  permissionSets: Array<{
    id: string;
    name: string;
  }>;
};

type ManagePermissionsSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member: Member | null;
  orgId: string;
};

interface ApiError {
  response?: {
    data?: {
      message?: string;
    };
  };
  message: string;
}

export function ManagePermissionsSheet({
  open,
  onOpenChange,
  member,
  orgId,
}: ManagePermissionsSheetProps) {
  const t = useTranslations();
  const [selectedPermissionSets, setSelectedPermissionSets] = useState<
    string[]
  >([]);

  const {
    data: permissionSets,
    isLoading: isLoadingPermissionSets,
    isError: permissionSetsFailed,
    refetch: refetchPermissionSets,
    isRefetching: isRefetchingPermissionSets,
  } = useOrganizationPermissionSetsQuery(orgId, open);
  const permissionSetName = usePermissionSetName();
  const permissionSetDescription = usePermissionSetDescription();

  const updateMutation = useUpdateMemberPermissionSetsMutation(
    orgId,
    member?.id || ""
  );

  useEffect(() => {
    if (member && open) {
      setSelectedPermissionSets(member.permissionSets.map((ps) => ps.id));
    }
  }, [member, open]);

  const handleTogglePermissionSet = (permissionSetId: string) => {
    setSelectedPermissionSets((prev) =>
      prev.includes(permissionSetId)
        ? prev.filter((id) => id !== permissionSetId)
        : [...prev, permissionSetId]
    );
  };

  const handleSave = () => {
    if (selectedPermissionSets.length === 0) {
      return;
    }

    updateMutation.mutate(
      { permissionSetIds: selectedPermissionSets },
      {
        onSuccess: () => {
          onOpenChange(false);
        },
      }
    );
  };

  if (!member) {
    return null;
  }

  const description = t.rich("org.members.manageSheet.description", {
    name: `${member.user.firstName} ${member.user.lastName}`,
    b: (chunks) => <span className="font-medium">{chunks}</span>,
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-md p-6">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            {t("org.members.table.managePermissions")}
          </SheetTitle>
          <SheetDescription>
            {description}
          </SheetDescription>
        </SheetHeader>

        <div className="py-6 space-y-4">
          {updateMutation.error && (
            <Alert variant="destructive">
              <AlertDescription>
                {(updateMutation.error as ApiError)?.response?.data?.message ||
                  updateMutation.error.message}
              </AlertDescription>
            </Alert>
          )}

          <div>
            <div className="text-sm font-medium mb-2">{t("org.members.emailLabel")}</div>
            <div className="text-sm text-muted-foreground">
              {member.user.email}
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-sm font-medium">{t("org.members.manageSheet.sets")}</div>

            {isLoadingPermissionSets ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : permissionSetsFailed && !permissionSets ? (
              <InlineError onRetry={() => refetchPermissionSets()} retrying={isRefetchingPermissionSets}>
                {t("org.members.permissionSetsLoadError")}
              </InlineError>
            ) : (
              <div className="space-y-3 max-h-[400px] overflow-y-auto">
                {permissionSets?.map((permissionSet) => (
                  <div
                    key={permissionSet.id}
                    className="flex items-start space-x-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <Checkbox
                      id={permissionSet.id}
                      checked={selectedPermissionSets.includes(
                        permissionSet.id
                      )}
                      onCheckedChange={() =>
                        handleTogglePermissionSet(permissionSet.id)
                      }
                    />
                    <div className="flex-1 space-y-1">
                      <Label
                        htmlFor={permissionSet.id}
                        className="text-sm font-medium cursor-pointer"
                      >
                        {permissionSetName(permissionSet)}
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        {permissionSetDescription(permissionSet)}
                      </p>
                      <div className="flex items-center gap-1 mt-1">
                        <Badge variant="outline" className="text-xs">
                          {t("org.members.permissionCount", { count: permissionSet.permissions.length })}
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {selectedPermissionSets.length === 0 &&
              !isLoadingPermissionSets && (
                <Alert>
                  <AlertDescription className="text-sm">
                    {t("org.members.manageSheet.selectAtLeast")}
                  </AlertDescription>
                </Alert>
              )}
          </div>
        </div>

        <SheetFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={updateMutation.isPending}
          >
            {t("org.members.manageSheet.cancel")}
          </Button>
          <Button
            onClick={handleSave}
            disabled={
              updateMutation.isPending ||
              isLoadingPermissionSets ||
              selectedPermissionSets.length === 0
            }
          >
            {updateMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t("org.members.manageSheet.saving")}
              </>
            ) : (
              t("org.members.manageSheet.save")
            )}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
