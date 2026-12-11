"use client";

import { useState, useMemo } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Loader2, UserMinus, Users, UserPlus, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { InlineError, PanelError } from "@/components/de";
import { OrganizationRole } from "@/types/approval-workflows";
import {
  useListMembersByRoleQuery,
  MemberWithRole,
} from "@/hooks/api/workflows/roles/use-list-members-by-role.query";
import { useRemoveRoleMutation } from "@/hooks/api/workflows/roles/use-remove-role.mutation";
import { useMembersQuery } from "@/hooks/api/organizations/use-members.query";
import { useAxios } from "@/hooks/api/useAxios";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import type { AxiosError } from "axios";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface MembersWithRoleSheetProps {
  orgId: string;
  role: OrganizationRole;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MembersWithRoleSheet({
  orgId,
  role,
  open,
  onOpenChange,
}: MembersWithRoleSheetProps) {
  const t = useTranslations();
  const axios = useAxios();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch, isRefetching } = useListMembersByRoleQuery({
    orgId,
    roleId: role.id,
    enabled: open,
  });

  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Fetch all organization members
  const {
    data: allMembersData,
    isLoading: isLoadingAllMembers,
    isError: allMembersFailed,
    refetch: refetchAllMembers,
    isRefetching: isRefetchingAllMembers,
  } = useMembersQuery({
      orgId,
      page: 1,
      limit: 100,
      isActive: true,
      enabled: open && showAddMember,
    });

  const removeMutation = useRemoveRoleMutation({
    organizationId: orgId,
    memberId: removingMemberId || "",
  });

  const [assigningMemberId, setAssigningMemberId] = useState<string | null>(
    null
  );
  const [isAssigning, setIsAssigning] = useState(false);

  // Filter out members who already have the role
  const availableMembers = useMemo(() => {
    if (!allMembersData?.data || !data?.members) return [];

    const memberIdsWithRole = new Set(data.members.map((m) => m.id));
    return allMembersData.data.filter((m) => !memberIdsWithRole.has(m.id));
  }, [allMembersData?.data, data?.members]);

  // Filter by search query
  const filteredAvailableMembers = useMemo(() => {
    if (!searchQuery) return availableMembers;

    const query = searchQuery.toLowerCase();
    return availableMembers.filter(
      (member) =>
        member.user.firstName.toLowerCase().includes(query) ||
        member.user.lastName.toLowerCase().includes(query) ||
        member.user.email.toLowerCase().includes(query)
    );
  }, [availableMembers, searchQuery]);

  const handleRemoveClick = (memberId: string) => {
    setRemovingMemberId(memberId);
    setConfirmOpen(true);
  };

  const handleConfirmRemove = () => {
    if (removingMemberId) {
      removeMutation.mutate(role.id, {
        onSuccess: () => {
          setConfirmOpen(false);
          setRemovingMemberId(null);
        },
      });
    }
  };

  const handleAddMember = async (memberId: string) => {
    setAssigningMemberId(memberId);
    setIsAssigning(true);

    try {
      await axios.post(`/organizations/${orgId}/members/${memberId}/roles`, {
        roleIds: [role.id],
      });

      // Invalidate queries to refresh data
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "roles", role.id, "members"],
      });
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "members"],
      });
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "roles"],
      });

      toast.success(t("workflows.roles.members.addSuccess"));
      setAssigningMemberId(null);
      setSearchQuery("");
    } catch (error) {
      const apiMessage = (error as AxiosError<{ message?: string }>)?.response?.data?.message;
      toast.error(apiMessage || t("workflows.roles.members.addError"));
    } finally {
      setIsAssigning(false);
    }
  };

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="sm:max-w-2xl overflow-y-auto p-6">
          <SheetHeader>
            <SheetTitle>{t("workflows.roles.members.title", { name: role.name })}</SheetTitle>
            <SheetDescription>
              {t("workflows.roles.members.description")}
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-6 mt-6">
            {/* Add Member Section */}
            <div className="space-y-3">
              {!showAddMember ? (
                <Button
                  onClick={() => setShowAddMember(true)}
                  variant="default"
                  className="w-full"
                >
                  <UserPlus className="mr-2 h-4 w-4" />
                  {t("workflows.roles.members.addToRole")}
                </Button>
              ) : (
                <div className="space-y-3 border rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-medium">{t("workflows.roles.members.addTitle")}</h4>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setShowAddMember(false);
                        setSearchQuery("");
                      }}
                    >
                      {t("workflows.roles.members.cancel")}
                    </Button>
                  </div>

                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder={t("workflows.roles.members.searchPlaceholder")}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9"
                    />
                  </div>

                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {isLoadingAllMembers ? (
                      <div className="flex items-center justify-center py-4">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                      </div>
                    ) : (allMembersFailed && !allMembersData) || (isError && !data) ? (
                      <InlineError
                        onRetry={() => (allMembersFailed ? refetchAllMembers() : refetch())}
                        retrying={isRefetchingAllMembers || isRefetching}
                      >
                        {t("workflows.roles.members.loadMembersError")}
                      </InlineError>
                    ) : filteredAvailableMembers.length > 0 ? (
                      filteredAvailableMembers.map((member) => (
                        <div
                          key={member.id}
                          className="flex items-center justify-between p-2 border rounded hover:bg-accent"
                        >
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8">
                              <AvatarFallback className="text-xs">
                                {getInitials(
                                  member.user.firstName,
                                  member.user.lastName
                                )}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="text-sm font-medium">
                                {member.user.firstName} {member.user.lastName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {member.user.email}
                              </p>
                            </div>
                          </div>
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => handleAddMember(member.id)}
                            disabled={
                              isAssigning && assigningMemberId === member.id
                            }
                          >
                            {isAssigning && assigningMemberId === member.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <UserPlus className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground text-center py-4">
                        {searchQuery
                          ? t("workflows.roles.members.noResults")
                          : t("workflows.roles.members.allHaveRole")}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <Separator />

            {/* Current Members List */}
            <div>
              <h4 className="text-sm font-medium mb-3">
                {t("workflows.roles.members.listTitle")}
              </h4>
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : isError && !data ? (
                <PanelError
                  title={t("workflows.roles.members.listError")}
                  onRetry={refetch}
                  retrying={isRefetching}
                  className="py-6"
                />
              ) : data?.members && data.members.length > 0 ? (
                <div className="space-y-2">
                  {data.members.map((member: MemberWithRole) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar>
                          <AvatarFallback>
                            {getInitials(
                              member.user.firstName,
                              member.user.lastName
                            )}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium">
                            {member.user.firstName} {member.user.lastName}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {member.user.email}
                          </p>
                        </div>
                      </div>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveClick(member.id)}
                        disabled={removeMutation.isPending}
                      >
                        <UserMinus className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <Users className="h-12 w-12 text-muted-foreground mb-3" />
                  <p className="text-sm text-muted-foreground">
                    {t("workflows.roles.members.empty")}
                  </p>
                </div>
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("workflows.roles.members.removeTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("workflows.roles.members.removeDescription", { name: role.name })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeMutation.isPending}>
              {t("workflows.roles.members.removeCancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmRemove}
              disabled={removeMutation.isPending}
            >
              {removeMutation.isPending
                ? t("workflows.roles.members.removing")
                : t("workflows.roles.members.remove")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
