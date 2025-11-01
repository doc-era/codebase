"use client";

import { useState, useEffect } from "react";
import {
  FileText,
  Folder,
  Calendar,
  User,
  Download,
  Eye,
  Loader2,
  Upload,
  Trash2,
  Edit2,
  Plus,
  Check,
  X,
  CheckCircle2,
  AlertCircle,
  Clock,
  MessageSquare,
  MoreVertical,
} from "lucide-react";
import { DocumentDate, TreeNode } from "@/types/document";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDistanceToNow, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useParams } from "next/navigation";
import { useDocumentVersionsQuery } from "@/hooks/api/documents/use-document-versions.query";
import { useDownloadFileMutation } from "@/hooks/api/storage/use-download-file.mutation";
import { useDeleteVersionMutation } from "@/hooks/api/documents/use-delete-version.mutation";
import { useCreateDocumentDateMutation } from "@/hooks/api/documents/dates/use-create-document-date.mutation";
import { useDeleteDocumentDateMutation } from "@/hooks/api/documents/dates/use-delete-document-date.mutation";
import { useListDocumentDatesQuery } from "@/hooks/api/documents/dates/use-list-document-dates.query";
import { UploadVersionDialog } from "./UploadVersionDialog";
import { DateNotificationsManager } from "./DateNotificationsManager";
import { EditDocumentDialog } from "./EditDocumentDialog";
import { EditFolderDialog } from "./EditFolderDialog";
import { DeleteFolderDialog } from "./DeleteFolderDialog";
import { DeleteDocumentDialog } from "./DeleteDocumentDialog";
import { ResolveDateDialog } from "./ResolveDateDialog";
import { SuggestedDatesCard } from "./SuggestedDatesCard";
import { CommentsSidebar } from "./comments/CommentsSidebar";
import {
  parseDate,
  formatBytes,
  getDateUrgency,
  getDaysUntilDate,
} from "@/lib/baseUtils";
import { OrganizationPermissionGuard } from "../guards/OrganizationPermissionGuard";
import { useMembersQuery } from "@/hooks/api/organizations/use-members.query";
import { WorkflowsFeatureGate } from "../workflows/WorkflowsFeatureGate";
import { useDocumentWorkflowsQuery } from "@/hooks/api/workflows/approvals/use-document-workflows.query";
import { usePendingApprovalsQuery } from "@/hooks/api/workflows/approvals/use-pending-approvals.query";
import { ApprovalWorkflowCard } from "../workflows/approvals/ApprovalWorkflowCard";
import { InitiateApprovalDialog } from "../workflows/approvals/InitiateApprovalDialog";
import { useDocumentTypesQuery } from "@/hooks/api/documents/document-types/use-document-types.query";
import { DocumentTypesBadges } from "./document-types/DocumentTypesBadges";
import { AssignDocumentTypesDialog } from "./document-types/AssignDocumentTypesDialog";
import { Tag, FileSignature } from "lucide-react";
import { useOrganizationProduct } from "../../hooks/use-product";
import { DocumentPreviewDialog } from "./DocumentPreviewDialog";
import { SignatureFeatureGate } from "./signatures/SignatureFeatureGate";
import { SignatureRequestsSection } from "./signatures/SignatureRequestsSection";
import { SignedVersionsSection } from "./signatures/SignedVersionsSection";
import { CreateSignatureRequestDialog } from "./signatures/CreateSignatureRequestDialog";

interface DocumentDetailsPanelProps {
  selectedNode: TreeNode | null;
}

export function DocumentDetailsPanel({
  selectedNode,
}: DocumentDetailsPanelProps) {
  const { orgId } = useParams<{ orgId: string }>();
  const [previewVersion, setPreviewVersion] = useState<{
    storageFileId: string;
    mimeType: string;
    fileName: string;
  } | null>(null);
  const [uploadVersionOpen, setUploadVersionOpen] = useState(false);
  const [editDocumentOpen, setEditDocumentOpen] = useState(false);
  const [editFolderOpen, setEditFolderOpen] = useState(false);
  const [deleteFolderOpen, setDeleteFolderOpen] = useState(false);
  const [deleteDocumentOpen, setDeleteDocumentOpen] = useState(false);
  const [isAddingDate, setIsAddingDate] = useState(false);
  const [newDateLabel, setNewDateLabel] = useState("");
  const [newDateValue, setNewDateValue] = useState("");
  const [showCommentsSidebar, setShowCommentsSidebar] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    versionId: string;
    versionNumber: number;
  } | null>(null);
  const [deleteDateConfirmation, setDeleteDateConfirmation] = useState<{
    dateId: string;
    dateLabel: string;
  } | null>(null);
  const [showResolvedDates, setShowResolvedDates] = useState(true);
  const [resolveDateDialog, setResolveDateDialog] = useState<{
    date: DocumentDate;
  } | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [currentMemberId, setCurrentMemberId] = useState<string>("");
  const [initiateApprovalOpen, setInitiateApprovalOpen] = useState(false);
  const [assignTypesOpen, setAssignTypesOpen] = useState(false);
  const [createSignatureRequestOpen, setCreateSignatureRequestOpen] =
    useState(false);
  const hasProduct = useOrganizationProduct(orgId);

  // Get current user ID from localStorage
  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        setCurrentUserId(user.id);
      } catch (error) {
        console.error("Error parsing user from localStorage", error);
      }
    }
  }, []);

  // Fetch organization members
  const { data: membersData } = useMembersQuery({
    orgId: orgId as string,
    page: 1,
    limit: 100, // Get enough members for the comments sidebar
    enabled: !!orgId,
  });

  // Find current member ID from members list
  useEffect(() => {
    if (membersData && currentUserId) {
      const currentMember = membersData.data.find(
        (member) => member.user.id === currentUserId
      );
      if (currentMember) {
        setCurrentMemberId(currentMember.id);
      }
    }
  }, [membersData, currentUserId]);

  const { data: versionsData, isLoading: isLoadingVersions } =
    useDocumentVersionsQuery({
      organizationId: orgId as string,
      documentId: selectedNode?.id || "",
      enabled: selectedNode?.type === "document",
    });

  const { data: datesData, isLoading: isLoadingDates } =
    useListDocumentDatesQuery({
      organizationId: orgId as string,
      documentId: selectedNode?.id || "",
      enabled: selectedNode?.type === "document",
    });

  const { data: workflowsData, isLoading: isLoadingWorkflows } =
    useDocumentWorkflowsQuery({
      orgId: orgId as string,
      documentId: selectedNode?.id || "",
      enabled:
        selectedNode?.type === "document" && hasProduct("document-workflows"),
    });

  const { data: pendingApprovalsData } = usePendingApprovalsQuery({
    orgId: orgId as string,
    enabled: hasProduct("document-workflows"),
  });

  // Create a Set of workflow IDs that user can approve
  const approvableWorkflowIds = new Set(
    pendingApprovalsData?.workflows?.map((w) => w.id) || []
  );

  const { data: documentTypesData, isLoading: isLoadingDocumentTypes } =
    useDocumentTypesQuery({
      organizationId: orgId as string,
      documentId: selectedNode?.id || "",
      enabled:
        selectedNode?.type === "document" && hasProduct("document-workflows"),
    });

  const downloadMutation = useDownloadFileMutation();

  const deleteVersionMutation = useDeleteVersionMutation({
    organizationId: orgId as string,
    documentId: selectedNode?.id || "",
  });

  const createDateMutation = useCreateDocumentDateMutation({
    organizationId: orgId as string,
    documentId: selectedNode?.id || "",
  });

  const deleteDateMutation = useDeleteDocumentDateMutation({
    organizationId: orgId as string,
    documentId: selectedNode?.id || "",
  });

  const handleDownload = async (storageFileId: string) => {
    try {
      const data = await downloadMutation.mutateAsync(storageFileId);

      // Trigger download
      const link = document.createElement("a");
      link.href = data.url;
      link.download = "";
      link.target = "_blank";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Failed to download file:", error);
      // You might want to show a toast notification here
    }
  };

  const handleDeleteConfirm = () => {
    if (deleteConfirmation) {
      deleteVersionMutation.mutate(
        { versionId: deleteConfirmation.versionId },
        {
          onSuccess: () => {
            setDeleteConfirmation(null);
          },
        }
      );
    }
  };

  const handleAddDate = async () => {
    if (!newDateLabel.trim() || !newDateValue) return;

    createDateMutation.mutate(
      {
        label: newDateLabel.trim(),
        date: newDateValue,
      },
      {
        onSuccess: () => {
          setNewDateLabel("");
          setNewDateValue("");
          setIsAddingDate(false);
        },
      }
    );
  };

  const handleCancelAddDate = () => {
    setNewDateLabel("");
    setNewDateValue("");
    setIsAddingDate(false);
  };

  const handleDeleteDateConfirm = () => {
    if (deleteDateConfirmation) {
      deleteDateMutation.mutate(
        { dateId: deleteDateConfirmation.dateId },
        {
          onSuccess: () => {
            setDeleteDateConfirmation(null);
          },
        }
      );
    }
  };

  if (!selectedNode) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <FileText className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">
            Selecione um item para ver detalhes
          </h3>
          <p className="text-sm text-muted-foreground">
            Clique em uma pasta ou documento na árvore à esquerda
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 @[600px]:space-y-6 p-3 @[600px]:p-4">
      {/* Header */}
      <div className="flex flex-col @[600px]:flex-row @[600px]:items-start gap-4">
        <div className="flex items-start gap-4 flex-1">
          <div className="p-3 rounded-lg bg-muted">
            {selectedNode.type === "folder" ? (
              <Folder className="h-8 w-8 text-blue-500" />
            ) : (
              <FileText className="h-8 w-8 text-green-500" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl @[600px]:text-2xl font-bold truncate">
              {selectedNode.name}
            </h2>
            {selectedNode.description && (
              <p className="text-sm text-muted-foreground capitalize">
                {selectedNode.description}
              </p>
            )}
          </div>
        </div>
        <div className="flex gap-2 items-center">
          {selectedNode.type === "document" && (
            <>
              {/* Menu dropdown - contém todas as ações */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="outline">
                    <MoreVertical className="h-4 w-4" />
                    <span className="sr-only">Mais opções</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <WorkflowsFeatureGate orgId={orgId as string}>
                    <OrganizationPermissionGuard permission="workflows.create">
                      <DropdownMenuItem
                        onClick={() => setInitiateApprovalOpen(true)}
                        className="@[600px]:hidden"
                      >
                        <CheckCircle2 className="h-4 w-4 mr-2" />
                        Iniciar Aprovação
                      </DropdownMenuItem>
                      <DropdownMenuSeparator className="@[600px]:hidden" />
                    </OrganizationPermissionGuard>
                  </WorkflowsFeatureGate>

                  {hasProduct("document-signer") && (
                    <OrganizationPermissionGuard permission="document_signer.create_request">
                      <DropdownMenuItem
                        onClick={() => setCreateSignatureRequestOpen(true)}
                      >
                        <FileSignature className="h-4 w-4 mr-2" />
                        Solicitar Assinatura
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </OrganizationPermissionGuard>
                  )}

                  <OrganizationPermissionGuard permission="comments.view">
                    <DropdownMenuItem
                      onClick={() =>
                        setShowCommentsSidebar(!showCommentsSidebar)
                      }
                    >
                      <MessageSquare className="h-4 w-4 mr-2" />
                      Comentários
                    </DropdownMenuItem>
                  </OrganizationPermissionGuard>

                  <OrganizationPermissionGuard permission="documents.edit">
                    <DropdownMenuItem onClick={() => setEditDocumentOpen(true)}>
                      <Edit2 className="h-4 w-4 mr-2" />
                      Editar
                    </DropdownMenuItem>
                  </OrganizationPermissionGuard>

                  <DropdownMenuSeparator />

                  <OrganizationPermissionGuard permission="documents.delete">
                    <DropdownMenuItem
                      onClick={() => setDeleteDocumentOpen(true)}
                      className="text-destructive focus:text-destructive"
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Excluir
                    </DropdownMenuItem>
                  </OrganizationPermissionGuard>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
          {selectedNode.type === "folder" && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline">
                  <MoreVertical className="h-4 w-4" />
                  <span className="sr-only">Mais opções</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <OrganizationPermissionGuard permission="folders.edit">
                  <DropdownMenuItem onClick={() => setEditFolderOpen(true)}>
                    <Edit2 className="h-4 w-4 mr-2" />
                    Editar
                  </DropdownMenuItem>
                </OrganizationPermissionGuard>

                <DropdownMenuSeparator />

                <OrganizationPermissionGuard permission="folders.delete">
                  <DropdownMenuItem
                    onClick={() => setDeleteFolderOpen(true)}
                    className="text-destructive focus:text-destructive"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Excluir
                  </DropdownMenuItem>
                </OrganizationPermissionGuard>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <Separator />

      {/* Departments */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <User className="h-4 w-4" />
            Departamentos
          </CardTitle>
        </CardHeader>
        <CardContent>
          {selectedNode.departments.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {selectedNode.departments.map((dept) => (
                <Badge key={dept.id} variant="secondary">
                  {dept.name}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Todos os membros da organização
            </p>
          )}
        </CardContent>
      </Card>

      {/* Document Types - only for documents */}
      {selectedNode.type === "document" && hasProduct("document-workflows") && (
        <OrganizationPermissionGuard permission="document-types.read">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <Tag className="h-4 w-4" />
                  Tipos
                </CardTitle>
                <OrganizationPermissionGuard permission="document-types.update">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setAssignTypesOpen(true)}
                  >
                    Gerenciar Tipos
                  </Button>
                </OrganizationPermissionGuard>
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingDocumentTypes ? (
                <Skeleton className="h-6 w-full" />
              ) : documentTypesData &&
                documentTypesData.documentTypes.length > 0 ? (
                <DocumentTypesBadges
                  documentTypes={documentTypesData.documentTypes}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Nenhum tipo atribuído a este documento
                </p>
              )}
            </CardContent>
          </Card>
        </OrganizationPermissionGuard>
      )}

      {/* Document Types Dialog */}
      {selectedNode.type === "document" && (
        <AssignDocumentTypesDialog
          organizationId={orgId as string}
          documentId={selectedNode.id}
          documentName={selectedNode.name}
          open={assignTypesOpen}
          onOpenChange={setAssignTypesOpen}
        />
      )}

      {/* Approval Workflows - only for documents */}
      {selectedNode.type === "document" && hasProduct("document-workflows") && (
        <WorkflowsFeatureGate orgId={orgId as string}>
          <OrganizationPermissionGuard permission="workflows.read">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" />
                  Aprovações
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isLoadingWorkflows && (
                  <div className="space-y-3">
                    {[1, 2].map((i) => (
                      <Skeleton key={i} className="h-20 w-full" />
                    ))}
                  </div>
                )}

                {!isLoadingWorkflows &&
                  (!workflowsData || workflowsData.length === 0) && (
                    <p className="text-sm text-muted-foreground">
                      Nenhum workflow de aprovação encontrado para este
                      documento.
                    </p>
                  )}

                {!isLoadingWorkflows &&
                  workflowsData &&
                  workflowsData.length > 0 && (
                    <div className="space-y-3">
                      {workflowsData.map((workflow) => (
                        <ApprovalWorkflowCard
                          key={workflow.id}
                          workflow={workflow}
                          orgId={orgId as string}
                          showApprovalActions={approvableWorkflowIds.has(
                            workflow.id
                          )}
                        />
                      ))}
                    </div>
                  )}
              </CardContent>
            </Card>
          </OrganizationPermissionGuard>
        </WorkflowsFeatureGate>
      )}

      {/* Signature Requests Section - only for documents */}
      {selectedNode.type === "document" && hasProduct("document-signer") && (
        <>
          <Separator />
          <SignatureFeatureGate organizationId={orgId as string}>
            <SignatureRequestsSection
              documentId={selectedNode.id}
              organizationId={orgId as string}
              versions={versionsData?.versions || []}
              currentUserId={currentUserId}
              onViewDocument={(versionId) => {
                const version = versionsData?.versions?.find(
                  (v) => v.id === versionId
                );
                if (version) {
                  setPreviewVersion({
                    storageFileId: version.storageFile.id,
                    mimeType: version.storageFile.mimeType,
                    fileName: version.storageFile.originalName,
                  });
                }
              }}
            />
          </SignatureFeatureGate>
        </>
      )}

      {/* Signed Versions Section - only for documents */}
      {selectedNode.type === "document" && hasProduct("document-signer") && (
        <>
          <Separator />
          <SignatureFeatureGate organizationId={orgId as string}>
            <SignedVersionsSection
              documentId={selectedNode.id}
              organizationId={orgId as string}
            />
          </SignatureFeatureGate>
        </>
      )}

      {/* Suggested Dates - only for documents */}
      {selectedNode.type === "document" && (
        <SuggestedDatesCard
          documentId={selectedNode.id}
          organizationId={orgId as string}
        />
      )}

      <OrganizationPermissionGuard permission="dates.view">
        {/* Important Dates - only for documents */}
        {selectedNode.type === "document" && (
          <Card>
            <CardHeader className="space-y-3">
              <div className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Datas Importantes
                </CardTitle>
                <OrganizationPermissionGuard permission="dates.create">
                  {!isAddingDate && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setIsAddingDate(true)}
                      disabled={createDateMutation.isPending}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Adicionar Data
                    </Button>
                  )}
                </OrganizationPermissionGuard>
              </div>
              {/* Filter toggle */}
              <div className="flex items-center space-x-2">
                <OrganizationPermissionGuard permission="dates.edit">
                  <Checkbox
                    id="show-resolved"
                    checked={showResolvedDates}
                    onCheckedChange={(checked) =>
                      setShowResolvedDates(checked as boolean)
                    }
                  />
                </OrganizationPermissionGuard>
                <Label
                  htmlFor="show-resolved"
                  className="text-sm font-normal text-muted-foreground cursor-pointer"
                >
                  Mostrar datas resolvidas
                </Label>
              </div>
            </CardHeader>
            <CardContent>
              {/* Loading state */}
              {isLoadingDates && (
                <div className="space-y-3">
                  {[1, 2].map((i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              )}

              {/* List of existing dates */}
              {!isLoadingDates &&
                datesData?.dates &&
                datesData.dates.length > 0 && (
                  <div className="space-y-3 mb-4">
                    {datesData.dates
                      .filter((date) => showResolvedDates || !date.resolved)
                      .map((date) => {
                        const urgency = getDateUrgency(
                          date.date,
                          date.resolved
                        );
                        const daysUntil = getDaysUntilDate(date.date);

                        // Badge config based on urgency
                        const getBadgeConfig = () => {
                          switch (urgency) {
                            case "resolved":
                              return {
                                variant: "secondary" as const,
                                icon: CheckCircle2,
                                text: "Resolvida",
                                className: "bg-green-100 text-green-800",
                              };
                            case "overdue":
                              return {
                                variant: "destructive" as const,
                                icon: AlertCircle,
                                text: `Vencida (${Math.abs(daysUntil)} ${Math.abs(daysUntil) === 1 ? "dia" : "dias"})`,
                                className: "",
                              };
                            case "urgent":
                              return {
                                variant: "destructive" as const,
                                icon: AlertCircle,
                                text: `Urgente (${daysUntil} ${daysUntil === 1 ? "dia" : "dias"})`,
                                className: "",
                              };
                            case "warning":
                              return {
                                variant: "secondary" as const,
                                icon: Clock,
                                text: `${daysUntil} ${daysUntil === 1 ? "dia" : "dias"}`,
                                className: "bg-yellow-100 text-yellow-800",
                              };
                            default:
                              return {
                                variant: "secondary" as const,
                                icon: Calendar,
                                text: `${daysUntil} ${daysUntil === 1 ? "dia" : "dias"}`,
                                className: "",
                              };
                          }
                        };

                        const badgeConfig = getBadgeConfig();
                        const BadgeIcon = badgeConfig.icon;

                        return (
                          <div
                            key={date.id}
                            className="flex justify-between items-start p-3 border rounded-md hover:bg-muted/50 transition-colors"
                          >
                            <div className="flex-1 space-y-2">
                              <div className="flex items-start gap-2">
                                <div className="flex-1">
                                  <p className="font-medium text-sm">
                                    {date.label}
                                  </p>
                                  <p className="text-sm text-muted-foreground">
                                    {format(
                                      parseDate(date.date),
                                      "dd 'de' MMMM 'de' yyyy",
                                      {
                                        locale: ptBR,
                                      }
                                    )}
                                  </p>
                                </div>
                                <Badge
                                  variant={badgeConfig.variant}
                                  className={badgeConfig.className}
                                >
                                  <BadgeIcon className="h-3 w-3 mr-1" />
                                  {badgeConfig.text}
                                </Badge>
                              </div>

                              {/* Resolution info tooltip */}
                              {date.resolved && date.resolvedBy && (
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <p className="text-xs text-muted-foreground cursor-help">
                                        Resolvida por{" "}
                                        {date.resolvedBy.firstName}{" "}
                                        {date.resolvedBy.lastName}
                                        {date.resolvedAt &&
                                          ` em ${format(new Date(date.resolvedAt), "dd/MM/yyyy")}`}
                                      </p>
                                    </TooltipTrigger>
                                    {date.resolutionNotes && (
                                      <TooltipContent>
                                        <p className="max-w-xs">
                                          {date.resolutionNotes}
                                        </p>
                                      </TooltipContent>
                                    )}
                                  </Tooltip>
                                </TooltipProvider>
                              )}

                              {/* Notifications for non-resolved dates */}
                              {!date.resolved && (
                                <div className="mt-3 pt-3 border-t">
                                  <DateNotificationsManager
                                    organizationId={orgId as string}
                                    documentId={selectedNode.id}
                                    dateId={date.id}
                                  />
                                </div>
                              )}
                            </div>

                            <div className="flex gap-1 ml-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setResolveDateDialog({ date })}
                                disabled={deleteDateMutation.isPending}
                              >
                                {date.resolved ? (
                                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                                ) : (
                                  <CheckCircle2 className="h-4 w-4" />
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setDeleteDateConfirmation({
                                    dateId: date.id,
                                    dateLabel: date.label,
                                  })
                                }
                                disabled={deleteDateMutation.isPending}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}

              <OrganizationPermissionGuard permission="dates.create">
                {/* Add date form */}
                {isAddingDate && (
                  <div className="space-y-3 p-3 border rounded-md bg-muted/30">
                    <div className="space-y-2">
                      <Label htmlFor="new-date-label">Descrição</Label>
                      <Input
                        id="new-date-label"
                        value={newDateLabel}
                        onChange={(e) => setNewDateLabel(e.target.value)}
                        placeholder="Ex: Data de validade, Data de assinatura..."
                        disabled={createDateMutation.isPending}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="new-date-value">Data</Label>
                      <DatePicker
                        value={newDateValue}
                        onChange={setNewDateValue}
                        disabled={createDateMutation.isPending}
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={handleAddDate}
                        disabled={
                          createDateMutation.isPending ||
                          !newDateLabel.trim() ||
                          !newDateValue
                        }
                      >
                        {createDateMutation.isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                            Adicionando...
                          </>
                        ) : (
                          <>
                            <Check className="h-4 w-4 mr-1" />
                            Adicionar
                          </>
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleCancelAddDate}
                        disabled={createDateMutation.isPending}
                      >
                        <X className="h-4 w-4 mr-1" />
                        Cancelar
                      </Button>
                    </div>
                  </div>
                )}
              </OrganizationPermissionGuard>
              {/* Empty state */}
              {!isLoadingDates &&
                !datesData?.dates?.length &&
                !isAddingDate && (
                  <p className="text-sm text-muted-foreground">
                    Nenhuma data importante cadastrada.
                  </p>
                )}
            </CardContent>
          </Card>
        )}
      </OrganizationPermissionGuard>

      <OrganizationPermissionGuard permission="documents.view">
        {/* Version History - only for documents */}
        {selectedNode.type === "document" && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-base">Histórico de Versões</CardTitle>

              <OrganizationPermissionGuard permission="documents.create">
                <Button
                  size="sm"
                  onClick={() => setUploadVersionOpen(true)}
                  variant="outline"
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Nova Versão
                </Button>
              </OrganizationPermissionGuard>
            </CardHeader>
            <CardContent>
              {isLoadingVersions && (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="space-y-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-3/4" />
                    </div>
                  ))}
                </div>
              )}

              {!isLoadingVersions && !versionsData?.versions?.length && (
                <Alert>
                  <AlertDescription>
                    Nenhuma versão encontrada para este documento.
                  </AlertDescription>
                </Alert>
              )}

              {!isLoadingVersions && versionsData?.versions && (
                <div className="space-y-4">
                  {versionsData.versions.map((version, index) => (
                    <div
                      key={version.id}
                      className="border rounded-lg p-4 space-y-3"
                    >
                      {/* Version Header */}
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={index === 0 ? "default" : "secondary"}
                          >
                            v{version.versionNumber}
                          </Badge>
                          {index === 0 && (
                            <Badge variant="outline">Atual</Badge>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setPreviewVersion({
                                storageFileId: version.storageFile.id,
                                mimeType: version.storageFile.mimeType,
                                fileName: version.storageFile.originalName,
                              })
                            }
                          >
                            <Eye className="h-4 w-4" />
                          </Button>

                          <OrganizationPermissionGuard permission="documents.download">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                handleDownload(version.storageFile.id)
                              }
                              disabled={downloadMutation.isPending}
                            >
                              {downloadMutation.isPending ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Download className="h-4 w-4" />
                              )}
                            </Button>
                          </OrganizationPermissionGuard>

                          <OrganizationPermissionGuard permission="documents.delete">
                            {/* Show delete button only for author */}
                            {currentUserId &&
                              version.uploadedBy.id === currentUserId && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    setDeleteConfirmation({
                                      versionId: version.id,
                                      versionNumber: version.versionNumber,
                                    })
                                  }
                                  disabled={deleteVersionMutation.isPending}
                                >
                                  {deleteVersionMutation.isPending &&
                                  deleteConfirmation?.versionId ===
                                    version.id ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <Trash2 className="h-4 w-4 text-destructive" />
                                  )}
                                </Button>
                              )}
                          </OrganizationPermissionGuard>
                        </div>
                      </div>

                      {/* File Info */}
                      <div className="space-y-1">
                        <p className="text-sm font-medium truncate">
                          {version.storageFile.originalName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {version.storageFile.mimeType} •{" "}
                          {formatBytes(version.storageFile.size)}
                        </p>
                      </div>

                      {/* Upload Info */}
                      <div className="text-xs text-muted-foreground">
                        <p>
                          Enviado por {version.uploadedBy.firstName}{" "}
                          {version.uploadedBy.lastName}
                        </p>
                        <p>
                          {formatDistanceToNow(new Date(version.createdAt), {
                            addSuffix: true,
                            locale: ptBR,
                          })}
                        </p>
                      </div>

                      {/* Upload Notes */}
                      {version.uploadNotes && (
                        <div className="pt-2 border-t">
                          <p className="text-sm text-muted-foreground">
                            {version.uploadNotes}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </OrganizationPermissionGuard>

      {/* Metadata */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Informações
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <span className="text-sm font-medium">Criado por</span>
            <p className="text-sm text-muted-foreground">
              {selectedNode.createdBy.firstName}{" "}
              {selectedNode.createdBy.lastName}
            </p>
            <p className="text-xs text-muted-foreground">
              {selectedNode.createdBy.email}
            </p>
          </div>
          <div>
            <span className="text-sm font-medium">Criado em</span>
            <p className="text-sm text-muted-foreground">
              {formatDistanceToNow(new Date(selectedNode.createdAt), {
                addSuffix: true,
                locale: ptBR,
              })}
            </p>
          </div>
          <div>
            <span className="text-sm font-medium">Atualizado em</span>
            <p className="text-sm text-muted-foreground">
              {formatDistanceToNow(new Date(selectedNode.updatedAt), {
                addSuffix: true,
                locale: ptBR,
              })}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Children count - only for folders */}
      {selectedNode.type === "folder" && selectedNode.children && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Conteúdo</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {selectedNode.children.length}{" "}
              {selectedNode.children.length === 1 ? "item" : "itens"}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Preview Dialog */}
      {previewVersion && (
        <DocumentPreviewDialog
          open={!!previewVersion}
          onOpenChange={(open) => !open && setPreviewVersion(null)}
          storageFileId={previewVersion.storageFileId}
          mimeType={previewVersion.mimeType}
          fileName={previewVersion.fileName}
        />
      )}

      {/* Upload Version Dialog */}
      {selectedNode.type === "document" && (
        <UploadVersionDialog
          open={uploadVersionOpen}
          onOpenChange={setUploadVersionOpen}
          organizationId={orgId as string}
          documentId={selectedNode.id}
          documentName={selectedNode.name}
        />
      )}

      {/* Edit Document Dialog */}
      {selectedNode.type === "document" && (
        <EditDocumentDialog
          open={editDocumentOpen}
          onOpenChange={setEditDocumentOpen}
          organizationId={orgId as string}
          document={selectedNode}
        />
      )}

      {/* Delete Document Dialog */}
      {selectedNode.type === "document" && (
        <DeleteDocumentDialog
          open={deleteDocumentOpen}
          onOpenChange={setDeleteDocumentOpen}
          organizationId={orgId as string}
          document={selectedNode}
          onSuccess={() => {
            setDeleteDocumentOpen(false);
          }}
        />
      )}

      {/* Edit Folder Dialog */}
      {selectedNode.type === "folder" && (
        <EditFolderDialog
          open={editFolderOpen}
          onOpenChange={setEditFolderOpen}
          organizationId={orgId as string}
          folder={selectedNode}
        />
      )}

      {/* Delete Folder Dialog */}
      {selectedNode.type === "folder" && (
        <DeleteFolderDialog
          open={deleteFolderOpen}
          onOpenChange={setDeleteFolderOpen}
          organizationId={orgId as string}
          folder={selectedNode}
          onSuccess={() => {
            setDeleteFolderOpen(false);
          }}
        />
      )}

      {/* Resolve Date Dialog */}
      {selectedNode.type === "document" && resolveDateDialog && (
        <ResolveDateDialog
          open={!!resolveDateDialog}
          onOpenChange={(open) => !open && setResolveDateDialog(null)}
          date={resolveDateDialog.date}
          organizationId={orgId as string}
          documentId={selectedNode.id}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={!!deleteConfirmation}
        onOpenChange={(open) => !open && setDeleteConfirmation(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir versão?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir a versão v
              {deleteConfirmation?.versionNumber}? Esta ação não pode ser
              desfeita e o arquivo será permanentemente removido.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteVersionMutation.isPending}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={deleteVersionMutation.isPending}
              className="bg-destructive hover:bg-destructive/90"
            >
              {deleteVersionMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Excluindo...
                </>
              ) : (
                "Excluir"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Date Confirmation Dialog */}
      <AlertDialog
        open={!!deleteDateConfirmation}
        onOpenChange={(open) => !open && setDeleteDateConfirmation(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir data?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir a data &quot;
              {deleteDateConfirmation?.dateLabel}&quot;? Esta ação não pode ser
              desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteDateMutation.isPending}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteDateConfirm}
              disabled={deleteDateMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteDateMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Excluindo...
                </>
              ) : (
                "Excluir"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Initiate Approval Dialog */}
      {selectedNode.type === "document" && hasProduct("document-workflows") && (
        <InitiateApprovalDialog
          open={initiateApprovalOpen}
          onOpenChange={setInitiateApprovalOpen}
          organizationId={orgId as string}
          documentId={selectedNode.id}
          documentName={selectedNode.name}
        />
      )}

      {/* Create Signature Request Dialog */}
      {selectedNode.type === "document" && hasProduct("document-signer") && (
        <CreateSignatureRequestDialog
          open={createSignatureRequestOpen}
          onOpenChange={setCreateSignatureRequestOpen}
          organizationId={orgId as string}
          documentId={selectedNode.id}
          versions={versionsData?.versions || []}
        />
      )}

      {/* Comments Sidebar */}
      {selectedNode.type === "document" && showCommentsSidebar && (
        <div className="fixed right-0 top-0 h-full w-[400px] z-50 shadow-lg">
          <CommentsSidebar
            organizationId={orgId as string}
            documentId={selectedNode.id}
            documentName={selectedNode.name}
            currentUserId={currentUserId}
            currentMemberId={currentMemberId}
            members={
              membersData?.data.map((member) => ({
                id: member.id,
                name: `${member.user.firstName} ${member.user.lastName}`,
                email: member.user.email,
              })) || []
            }
            versions={versionsData?.versions || []}
            onClose={() => setShowCommentsSidebar(false)}
          />
        </div>
      )}
    </div>
  );
}
