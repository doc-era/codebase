import { useState } from "react";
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
import { ApprovalPolicy } from "@/types/approval-workflows";
import { Card, CardContent } from "@/components/ui/card";

interface InitiateApprovalDialogProps {
  organizationId: string;
  documentId: string;
  documentName: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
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
                  <span className="text-red-500 ml-1">*</span>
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
}: InitiateApprovalDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [selectedPolicyId, setSelectedPolicyId] = useState<string>("");

  // Use controlled or uncontrolled mode
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = controlledOnOpenChange || setInternalOpen;

  const { data: policiesData, isLoading: loadingPolicies } =
    useListApprovalPoliciesQuery({
      orgId: organizationId,
      isActive: true,
      enabled: open,
    });

  const initiateMutation = useInitiateWorkflowMutation();

  const policies = policiesData?.policies || [];
  const selectedPolicy = policies.find((p) => p.id === selectedPolicyId);

  const handleInitiate = () => {
    if (!selectedPolicyId) return;

    initiateMutation.mutate(
      {
        orgId: organizationId,
        documentId,
        data: { policyId: selectedPolicyId },
      },
      {
        onSuccess: () => {
          setOpen(false);
          setSelectedPolicyId("");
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
            disabled={!selectedPolicyId || initiateMutation.isPending}
          >
            {initiateMutation.isPending ? "Iniciando..." : "Iniciar Workflow"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
