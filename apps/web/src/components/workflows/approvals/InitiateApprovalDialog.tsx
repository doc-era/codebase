import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useListApprovalPoliciesQuery } from "@/hooks/api/workflows/policies/use-list-approval-policies.query";
import { useInitiateWorkflowMutation } from "@/hooks/api/workflows/approvals/use-initiate-workflow.mutation";
import { useDocumentVersionsQuery } from "@/hooks/api/documents/use-document-versions.query";
import { ApprovalPolicy } from "@/types/approval-workflows";
import { Card, CardContent } from "@/components/ui/card";
import { InlineError } from "@/components/de";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface InitiateApprovalDialogProps {
  organizationId: string;
  documentId: string;
  documentName: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
  defaultVersionId?: string;
}

function PolicyDetails({ policy }: { policy: ApprovalPolicy }) {
  return (
    <Card className="bg-muted/50">
      <CardContent className="pt-4 space-y-2">
        <div>
          <p className="text-sm font-medium">Descrição:</p>
          <p className="text-sm text-muted-foreground">
            {policy.description || "Sem descrição"}
          </p>
        </div>
        <div>
          <p className="text-sm font-medium">Etapas ({policy.steps.length}):</p>
          <ul className="text-sm text-muted-foreground space-y-1 mt-1">
            {policy.steps.map((step) => (
              <li key={step.id}>
                {step.stepOrder}. {step.stepName}
                {step.isRequired && (
                  <span className="text-de-danger ml-1">*</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

export function InitiateApprovalDialog({
  organizationId,
  documentId,
  documentName,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  trigger,
  defaultVersionId = "",
}: InitiateApprovalDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [selectedPolicyId, setSelectedPolicyId] = useState<string>("");
  const [selectedVersionId, setSelectedVersionId] = useState<string>(defaultVersionId);

  // Update selectedVersionId when defaultVersionId changes
  useEffect(() => {
    if (defaultVersionId) {
      setSelectedVersionId(defaultVersionId);
    }
  }, [defaultVersionId]);

  // Use controlled or uncontrolled mode
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = controlledOnOpenChange || setInternalOpen;

  const {
    data: policiesData,
    isLoading: loadingPolicies,
    isError: policiesFailed,
    refetch: retryPolicies,
    isRefetching: isRetryingPolicies,
  } = useListApprovalPoliciesQuery({
    orgId: organizationId,
    isActive: true,
    enabled: open,
  });

  const {
    data: versionsData,
    isLoading: loadingVersions,
    isError: versionsFailed,
    refetch: retryVersions,
    isRefetching: isRetryingVersions,
  } = useDocumentVersionsQuery({
      organizationId,
      documentId,
      enabled: open,
    });

  const initiateMutation = useInitiateWorkflowMutation();

  const policies = policiesData?.policies || [];
  const versions = versionsData?.versions || [];
  const selectedPolicy = policies.find((p) => p.id === selectedPolicyId);

  // Auto-select the latest version (highest version number) when versions are loaded
  if (versions.length > 0 && !selectedVersionId) {
    const latestVersion = versions.reduce((latest, current) =>
      current.versionNumber > latest.versionNumber ? current : latest
    );
    setSelectedVersionId(latestVersion.id);
  }

  const handleInitiate = () => {
    if (!selectedPolicyId || !selectedVersionId) return;

    initiateMutation.mutate(
      {
        orgId: organizationId,
        documentId,
        data: {
          policyId: selectedPolicyId,
          documentVersionId: selectedVersionId,
        },
      },
      {
        onSuccess: () => {
          setOpen(false);
          setSelectedPolicyId("");
          setSelectedVersionId("");
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Iniciar Workflow de Aprovação</DialogTitle>
          <DialogDescription>
            Selecione uma política de aprovação para iniciar o processo de
            aprovação do documento <strong>{documentName}</strong>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="version">Versão do Documento</Label>
            <Select
              value={selectedVersionId}
              onValueChange={setSelectedVersionId}
            >
              <SelectTrigger id="version">
                <SelectValue placeholder="Selecione uma versão" />
              </SelectTrigger>
              <SelectContent>
                {loadingVersions ? (
                  <SelectItem value="loading" disabled>
                    Carregando...
                  </SelectItem>
                ) : versionsFailed && versions.length === 0 ? (
                  <SelectItem value="error" disabled>
                    Erro ao carregar as versões
                  </SelectItem>
                ) : versions.length === 0 ? (
                  <SelectItem value="empty" disabled>
                    Nenhuma versão encontrada
                  </SelectItem>
                ) : (
                  versions
                    .sort((a, b) => b.versionNumber - a.versionNumber)
                    .map((version) => (
                      <SelectItem key={version.id} value={version.id}>
                        Versão {version.versionNumber} -{" "}
                        {format(
                          new Date(version.createdAt),
                          "dd/MM/yyyy HH:mm",
                          {
                            locale: ptBR,
                          }
                        )}
                        {version.uploadNotes && ` - ${version.uploadNotes}`}
                      </SelectItem>
                    ))
                )}
              </SelectContent>
            </Select>
            {versionsFailed && (
              <InlineError onRetry={retryVersions} retrying={isRetryingVersions}>
                Não foi possível carregar as versões do documento.
              </InlineError>
            )}
            <p className="text-xs text-muted-foreground">
              Selecione qual versão do documento deve ser aprovada
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="policy">Política de Aprovação</Label>
            <Select
              value={selectedPolicyId}
              onValueChange={setSelectedPolicyId}
            >
              <SelectTrigger id="policy">
                <SelectValue placeholder="Selecione uma política" />
              </SelectTrigger>
              <SelectContent>
                {loadingPolicies ? (
                  <SelectItem value="loading" disabled>
                    Carregando...
                  </SelectItem>
                ) : policiesFailed && policies.length === 0 ? (
                  <SelectItem value="error" disabled>
                    Erro ao carregar as políticas
                  </SelectItem>
                ) : policies.length === 0 ? (
                  <SelectItem value="empty" disabled>
                    Nenhuma política ativa encontrada
                  </SelectItem>
                ) : (
                  policies.map((policy) => (
                    <SelectItem key={policy.id} value={policy.id}>
                      {policy.name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            {policiesFailed && (
              <InlineError onRetry={retryPolicies} retrying={isRetryingPolicies}>
                Não foi possível carregar as políticas de aprovação.
              </InlineError>
            )}
          </div>

          {selectedPolicy && <PolicyDetails policy={selectedPolicy} />}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={initiateMutation.isPending}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleInitiate}
            disabled={
              !selectedPolicyId ||
              !selectedVersionId ||
              initiateMutation.isPending
            }
          >
            {initiateMutation.isPending ? "Iniciando..." : "Iniciar Workflow"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
