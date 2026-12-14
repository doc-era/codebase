"use client";

import { useState, useEffect } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Search,
  Loader2,
  Users,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  MoreVertical,
  Shield,
  UserCog,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMembersQuery } from "@/hooks/api/organizations/use-members.query";
import { useOrganizationPermissionSetsQuery } from "@/hooks/api/organizations/use-organization-permission-sets.query";
import { usePermissionSetName } from "@/lib/permission-sets";
import { ManagePermissionsSheet } from "./ManagePermissionsSheet";
import { OrganizationPermissionGuard } from "../../guards/OrganizationPermissionGuard";
import { AssignRolesDialog } from "../../workflows/roles/AssignRolesDialog";
import { MemberRolesCell } from "./MemberRolesCell";

type MembersTableProps = {
  orgId: string;
};

type Member = {
  id: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  permissionSets: Array<{
    id: string;
    name: string;
    description: string;
  }>;
  isActive: boolean;
  joinedAt: string;
};

export function MembersTable({ orgId }: MembersTableProps) {
  const t = useTranslations();
  const locale = useLocale();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortBy, setSortBy] = useState("joinedAt");
  const [sortOrder, setSortOrder] = useState<"ASC" | "DESC">("DESC");
  const [isActive, setIsActive] = useState<boolean | undefined>(undefined);
  const [permissionSetId, setPermissionSetId] = useState<string | undefined>(
    undefined
  );
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [permissionsSheetOpen, setPermissionsSheetOpen] = useState(false);
  const [rolesDialogOpen, setRolesDialogOpen] = useState(false);

  const handleManagePermissions = (member: Member) => {
    setSelectedMember(member);
    setPermissionsSheetOpen(true);
  };

  const handleManageRoles = (member: Member) => {
    setSelectedMember(member);
    setRolesDialogOpen(true);
  };

  const { data: permissionSets } = useOrganizationPermissionSetsQuery(
    orgId,
    true
  );
  const permissionSetName = usePermissionSetName();
  // Members' sets carry no systemKey: take it from the org's list by id.
  const memberSetName = (set: { id: string; name: string }) =>
    permissionSetName(permissionSets?.find((s) => s.id === set.id) ?? set);

  const { data, isLoading, error } = useMembersQuery({
    orgId,
    page,
    limit,
    search: debouncedSearch,
    isActive,
    permissionSetId,
    sortBy,
    sortOrder,
  });

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1); // Reset to first page on search
    }, 500);

    return () => clearTimeout(timer);
  }, [search]);

  const handleSort = (column: string) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === "ASC" ? "DESC" : "ASC");
    } else {
      setSortBy(column);
      setSortOrder("DESC");
    }
  };

  const getSortIcon = (column: string) => {
    if (sortBy !== column) {
      return <ChevronsUpDown className="h-4 w-4 ml-1" />;
    }
    return sortOrder === "ASC" ? (
      <ChevronUp className="h-4 w-4 ml-1" />
    ) : (
      <ChevronDown className="h-4 w-4 ml-1" />
    );
  };

  const sortIcons = {
    firstName: getSortIcon("firstName"),
    email: getSortIcon("email"),
    joinedAt: getSortIcon("joinedAt"),
  };

  const members = data?.data || [];
  const pagination = data?.pagination;

  const startIndex = pagination
    ? (pagination.page - 1) * pagination.limit + 1
    : 0;
  const endIndex = pagination
    ? Math.min(pagination.page * pagination.limit, pagination.total)
    : 0;

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {t("org.members.table.loadError", { message: error.message })}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t("org.members.table.searchPlaceholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select
          value={permissionSetId || "all"}
          onValueChange={(value) =>
            setPermissionSetId(value === "all" ? undefined : value)
          }
        >
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder={t("org.members.table.permissionsFilter")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("org.members.table.allPermissions")}</SelectItem>
            {permissionSets?.map((set) => (
              <SelectItem key={set.id} value={set.id}>
                {permissionSetName(set)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={
            isActive === undefined ? "all" : isActive ? "active" : "inactive"
          }
          onValueChange={(value) =>
            setIsActive(
              value === "all" ? undefined : value === "active" ? true : false
            )
          }
        >
          <SelectTrigger className="w-full sm:w-[150px]">
            <SelectValue placeholder={t("org.members.table.statusFilter")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("org.members.table.statusAll")}</SelectItem>
            <SelectItem value="active">{t("org.ui.active")}</SelectItem>
            <SelectItem value="inactive">{t("org.ui.inactive")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Desktop: Table */}
      <div className="hidden @[900px]:block">
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>
                  <Button
                    variant="ghost"
                    className="h-auto p-0 hover:bg-transparent font-semibold"
                    onClick={() => handleSort("firstName")}
                  >
                    {t("org.members.table.name")}
                    {sortIcons.firstName}
                  </Button>
                </TableHead>
                <TableHead>
                  <Button
                    variant="ghost"
                    className="h-auto p-0 hover:bg-transparent font-semibold"
                    onClick={() => handleSort("email")}
                  >
                    {t("org.members.table.email")}
                    {sortIcons.email}
                  </Button>
                </TableHead>
                <TableHead>{t("org.members.table.permissionsFilter")}</TableHead>
                <TableHead>{t("org.members.table.roles")}</TableHead>
                <TableHead>
                  <Button
                    variant="ghost"
                    className="h-auto p-0 hover:bg-transparent font-semibold"
                    onClick={() => handleSort("joinedAt")}
                  >
                    {t("org.members.table.joinedAt")}
                    {sortIcons.joinedAt}
                  </Button>
                </TableHead>
                <TableHead>{t("org.members.table.statusFilter")}</TableHead>
                <TableHead className="text-right">{t("org.members.table.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32">
                    <div className="flex items-center justify-center">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  </TableCell>
                </TableRow>
              ) : members.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32">
                    <div className="flex flex-col items-center justify-center text-center">
                      <div className="rounded-full bg-muted p-3 mb-4">
                        <Users className="h-6 w-6 text-muted-foreground" />
                      </div>
                      <h3 className="text-lg font-semibold mb-1">
                        {t("org.members.table.emptyTitle")}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        {search || isActive !== undefined || permissionSetId
                          ? t("org.members.table.emptyFiltered")
                          : t("org.members.table.emptyInvite")}
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                members.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell className="font-medium">
                      {member.user.firstName} {member.user.lastName}
                    </TableCell>
                    <TableCell>{member.user.email}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {member.permissionSets.map((set) => (
                          <Badge key={set.id} variant="secondary">
                            {memberSetName(set)}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <MemberRolesCell orgId={orgId} memberId={member.id} />
                    </TableCell>
                    <TableCell>
                      {new Date(member.joinedAt).toLocaleDateString(locale)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={member.isActive ? "default" : "secondary"}
                      >
                        {member.isActive ? t("org.ui.active") : t("org.ui.inactive")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <OrganizationPermissionGuard permission={"members.edit"}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => handleManagePermissions(member)}
                            >
                              <Shield className="mr-2 h-4 w-4" />
                              {t("org.members.table.managePermissions")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleManageRoles(member)}
                            >
                              <UserCog className="mr-2 h-4 w-4" />
                              {t("org.members.table.manageRoles")}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </OrganizationPermissionGuard>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Mobile: Cards */}
      <div className="@[900px]:hidden space-y-3">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : members.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="rounded-full bg-muted p-3 mb-4">
              <Users className="h-6 w-6 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-1">
              {t("org.members.table.emptyTitle")}
            </h3>
            <p className="text-sm text-muted-foreground">
              {search || isActive !== undefined || permissionSetId
                ? t("org.members.table.emptyFiltered")
                : t("org.members.table.emptyInvite")}
            </p>
          </div>
        ) : (
          members.map((member) => (
            <div key={member.id} className="border rounded-lg p-4 space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">
                    {member.user.firstName} {member.user.lastName}
                  </p>
                  <p className="text-sm text-muted-foreground truncate">
                    {member.user.email}
                  </p>
                </div>
                <div className="flex items-center gap-2 ml-2">
                  <Badge variant={member.isActive ? "default" : "secondary"}>
                    {member.isActive ? t("org.ui.active") : t("org.ui.inactive")}
                  </Badge>
                  <OrganizationPermissionGuard permission={"members.edit"}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => handleManagePermissions(member)}
                        >
                          <Shield className="mr-2 h-4 w-4" />
                          {t("org.members.table.managePermissions")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleManageRoles(member)}
                        >
                          <UserCog className="mr-2 h-4 w-4" />
                          {t("org.members.table.manageRoles")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </OrganizationPermissionGuard>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    {t("org.members.table.permissionsLabel")}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {member.permissionSets.map((set) => (
                      <Badge
                        key={set.id}
                        variant="secondary"
                        className="text-xs"
                      >
                        {memberSetName(set)}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">{t("org.members.table.rolesLabel")}</span>
                  <MemberRolesCell orgId={orgId} memberId={member.id} />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    {t("org.members.table.joinedLabel")}
                  </span>
                  <span className="text-sm">
                    {new Date(member.joinedAt).toLocaleDateString(locale)}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pagination: only once there is more than the smallest page size (10) */}
      {pagination && pagination.total > 10 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-sm text-muted-foreground">
            {t("org.members.table.showing", { start: startIndex, end: endIndex, total: pagination.total })}
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={limit.toString()}
              onValueChange={(value) => {
                setLimit(Number(value));
                setPage(1);
              }}
            >
              <SelectTrigger className="w-[100px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="25">25</SelectItem>
                <SelectItem value="50">50</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(1)}
                disabled={page === 1}
              >
                {t("org.members.table.first")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
              >
                {t("org.ui.previous")}
              </Button>
              <div className="px-4 py-2 text-sm">
                {t("org.members.table.page", { page, total: pagination.totalPages })}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page + 1)}
                disabled={page === pagination.totalPages}
              >
                {t("org.ui.next")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(pagination.totalPages)}
                disabled={page === pagination.totalPages}
              >
                {t("org.members.table.last")}
              </Button>
            </div>
          </div>
        </div>
      )}

      <ManagePermissionsSheet
        open={permissionsSheetOpen}
        onOpenChange={setPermissionsSheetOpen}
        member={selectedMember}
        orgId={orgId}
      />

      {selectedMember && (
        <AssignRolesDialog
          orgId={orgId}
          memberId={selectedMember.id}
          memberName={`${selectedMember.user.firstName} ${selectedMember.user.lastName}`}
          open={rolesDialogOpen}
          onOpenChange={setRolesDialogOpen}
        />
      )}
    </div>
  );
}
