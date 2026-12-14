"use client";

import { useState, useMemo } from "react";
import { Loader2, UserPlus, Search } from "lucide-react";
import { AxiosError } from "axios";
import { useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { InlineError } from "@/components/de";
import { useMembersQuery } from "@/hooks/api/organizations/use-members.query";
import { useMemberDepartments } from "@/hooks/api/organizations/departments/use-member-departments";
import { useAssignMemberDepartmentsMutation } from "@/hooks/api/organizations/departments/assign-member-departments.mutation";

interface AddDepartmentMembersDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  departmentId: string;
  currentMemberIds: string[];
}

export function AddDepartmentMembersDialog({
  open,
  onOpenChange,
  organizationId,
  departmentId,
  currentMemberIds,
}: AddDepartmentMembersDialogProps) {
  const t = useTranslations();
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch all members
  const {
    data: membersData,
    isLoading: isLoadingMembers,
    isError: membersFailed,
    refetch: refetchMembers,
    isRefetching: isRefetchingMembers,
  } = useMembersQuery({
    orgId: organizationId,
    page: 1,
    limit: 100,
    enabled: open,
  });

  // Fetch all departments with members to track department assignments
  // Needed to keep each person's other departments when saving.
  const {
    getMemberDepartmentIds,
    isLoading: isLoadingMemberDepartments,
    isSuccess: memberDepartmentsLoaded,
    isError: memberDepartmentsFailed,
    refetch: refetchMemberDepartments,
    isRefetching: isRefetchingMemberDepartments,
  } = useMemberDepartments({
    organizationId,
    enabled: open,
  });

  const assignMutation = useAssignMemberDepartmentsMutation({
    organizationId,
  });

  // Filter out members already in this department
  const availableMembers = useMemo(() => {
    if (!membersData?.data) return [];
    return membersData.data.filter(
      (member) => !currentMemberIds.includes(member.id)
    );
  }, [membersData, currentMemberIds]);

  // Filter by search query
  const filteredMembers = useMemo(() => {
    if (!searchQuery.trim()) return availableMembers;

    const query = searchQuery.toLowerCase();
    return availableMembers.filter((member) => {
      const fullName =
        `${member.user.firstName} ${member.user.lastName}`.toLowerCase();
      const email = member.user.email.toLowerCase();
      return fullName.includes(query) || email.includes(query);
    });
  }, [availableMembers, searchQuery]);

  const handleToggleMember = (memberId: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  };

  const handleSelectAll = () => {
    if (selectedMemberIds.length === filteredMembers.length) {
      setSelectedMemberIds([]);
    } else {
      setSelectedMemberIds(filteredMembers.map((m) => m.id));
    }
  };

  const handleAdd = async () => {
    if (selectedMemberIds.length === 0 || !memberDepartmentsLoaded) return;

    setIsSubmitting(true);
    setError(null);

    try {
      // Add members one by one
      for (const memberId of selectedMemberIds) {
        // Get the member's current departments
        const currentDepartments = getMemberDepartmentIds(memberId);

        // Add this department if not already present
        const updatedDepartments = currentDepartments.includes(departmentId)
          ? currentDepartments
          : [...currentDepartments, departmentId];

        await assignMutation.mutateAsync({
          memberId,
          data: { departmentIds: updatedDepartments },
        });
      }

      setSelectedMemberIds([]);
      setSearchQuery("");
      onOpenChange(false);
    } catch (err) {
      const axiosError = err as AxiosError<{ message?: string }>;
      setError(
        axiosError.response?.data?.message || t("org.departments.addMembers.error")
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      setSelectedMemberIds([]);
      setSearchQuery("");
      setError(null);
      onOpenChange(false);
    }
  };

  const isLoading = isLoadingMembers || isLoadingMemberDepartments;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="font-de-sans sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            {t("org.departments.addMembers.title")}
          </DialogTitle>
          <DialogDescription>{t("org.departments.addMembers.description")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("org.departments.addMembers.searchPlaceholder")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
              disabled={isSubmitting}
            />
          </div>

          {/* Select All */}
          {filteredMembers.length > 0 && (
            <div className="flex items-center gap-2 py-2 border-b">
              <Checkbox
                id="select-all"
                checked={
                  selectedMemberIds.length === filteredMembers.length &&
                  filteredMembers.length > 0
                }
                onCheckedChange={handleSelectAll}
                disabled={isSubmitting}
              />
              <Label htmlFor="select-all" className="text-sm cursor-pointer">
                {t("org.departments.addMembers.selectAll", { count: filteredMembers.length })}
              </Label>
            </div>
          )}

          {memberDepartmentsFailed && (
            <InlineError onRetry={() => refetchMemberDepartments()} retrying={isRefetchingMemberDepartments}>
              {t("org.departments.addMembers.currentError")}
            </InlineError>
          )}

          {/* Members List */}
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : membersFailed && !membersData ? (
            <InlineError onRetry={() => refetchMembers()} retrying={isRefetchingMembers}>
              {t("org.departments.addMembers.membersError")}
            </InlineError>
          ) : filteredMembers.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-sm text-muted-foreground">
                {searchQuery
                  ? t("org.departments.addMembers.noMatch")
                  : t("org.departments.addMembers.allIn")}
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {filteredMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <Checkbox
                    id={member.id}
                    checked={selectedMemberIds.includes(member.id)}
                    onCheckedChange={() => handleToggleMember(member.id)}
                    disabled={isSubmitting}
                  />
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="text-xs">
                      {member.user.firstName[0]}
                      {member.user.lastName[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <Label
                      htmlFor={member.id}
                      className="text-sm font-medium cursor-pointer block truncate"
                    >
                      {member.user.firstName} {member.user.lastName}
                    </Label>
                    <p className="text-xs text-muted-foreground truncate">
                      {member.user.email}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {selectedMemberIds.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {t("org.departments.addMembers.selected", { count: selectedMemberIds.length })}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            {t("org.departments.addMembers.cancel")}
          </Button>
          <Button
            onClick={handleAdd}
            disabled={isSubmitting || selectedMemberIds.length === 0 || !memberDepartmentsLoaded}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t("org.departments.addMembers.adding")}
              </>
            ) : (
              selectedMemberIds.length > 0
                ? t("org.departments.addMembers.addCount", { count: selectedMemberIds.length })
                : t("org.departments.addMembers.add")
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
