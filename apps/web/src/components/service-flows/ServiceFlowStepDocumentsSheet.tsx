"use client";

import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Edit2 } from "lucide-react";
import { useListServiceFlowStepDocumentsQuery } from "@/hooks/api/service-flows/use-list-service-flow-step-documents.query";
import { useCreateServiceFlowStepDocumentMutation } from "@/hooks/api/service-flows/use-create-service-flow-step-document.mutation";
import { useUpdateServiceFlowStepDocumentMutation } from "@/hooks/api/service-flows/use-update-service-flow-step-document.mutation";
import { useDeleteServiceFlowStepDocumentMutation } from "@/hooks/api/service-flows/use-delete-service-flow-step-document.mutation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  serviceFlowId: string;
  stepId: string;
  stepName: string;
};

export function ServiceFlowStepDocumentsSheet({
  open,
  onOpenChange,
  organizationId,
  serviceFlowId,
  stepId,
  stepName,
}: Props) {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingDocument, setEditingDocument] = useState<{
    id: string;
    name: string;
    isRequired: boolean;
  } | null>(null);
  const [documentName, setDocumentName] = useState("");
  const [isRequired, setIsRequired] = useState(false);

  const { data: documentsData, isLoading } =
    useListServiceFlowStepDocumentsQuery({
      organizationId,
      serviceFlowId,
      stepId,
      enabled: open,
    });

  const createMutation = useCreateServiceFlowStepDocumentMutation({
    organizationId,
    serviceFlowId,
    stepId,
  });

  const updateMutation = useUpdateServiceFlowStepDocumentMutation({
    organizationId,
    serviceFlowId,
    stepId,
    documentId: editingDocument?.id || "",
  });

  // Reset editing state when sheet closes
  const handleSheetOpenChange = (open: boolean) => {
    onOpenChange(open);
    if (!open) {
      setEditingDocument(null);
      setDocumentName("");
      setIsRequired(false);
    }
  };

  const deleteMutation = useDeleteServiceFlowStepDocumentMutation({
    organizationId,
    serviceFlowId,
    stepId,
  });

  const documents = documentsData?.data || [];

  const handleCreate = () => {
    if (!documentName.trim()) return;

    createMutation.mutate(
      {
        name: documentName.trim(),
        isRequired,
      },
      {
        onSuccess: () => {
          setIsCreateDialogOpen(false);
          setDocumentName("");
          setIsRequired(false);
        },
      }
    );
  };

  const handleEdit = (document: {
    id: string;
    name: string;
    isRequired: boolean;
  }) => {
    setEditingDocument(document);
    setDocumentName(document.name);
    setIsRequired(document.isRequired);
  };

  const handleUpdate = () => {
    if (!editingDocument || !documentName.trim()) return;

    updateMutation.mutate(
      {
        name: documentName.trim(),
        isRequired,
      },
      {
        onSuccess: () => {
          setEditingDocument(null);
          setDocumentName("");
          setIsRequired(false);
        },
      }
    );
  };

  const handleDelete = (documentId: string) => {
    if (confirm("Tem certeza que deseja remover este documento?")) {
      deleteMutation.mutate(documentId);
    }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={handleSheetOpenChange}>
        <SheetContent className="sm:max-w-lg overflow-y-auto p-6">
          <SheetHeader className="space-y-2 px-0 pt-0 pb-6">
            <SheetTitle>Documentos Exigidos</SheetTitle>
            <SheetDescription>
              Gerencie os documentos exigidos para o passo &quot;{stepName}
              &quot;
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-6">
            <Button
              onClick={() => setIsCreateDialogOpen(true)}
              className="w-full"
              size="sm"
            >
              <Plus className="h-4 w-4 mr-2" />
              Adicionar Documento
            </Button>

            {isLoading ? (
              <div className="text-center py-12 text-muted-foreground">
                Carregando...
              </div>
            ) : documents.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                Nenhum documento exigido ainda
              </div>
            ) : (
              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {documents.map((doc) => (
                      <TableRow key={doc.id}>
                        <TableCell className="font-medium">
                          {doc.name}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              doc.isRequired ? "destructive" : "secondary"
                            }
                          >
                            {doc.isRequired ? "Obrigatório" : "Opcional"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEdit(doc)}
                            >
                              <Edit2 className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete(doc.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar Documento</DialogTitle>
            <DialogDescription>
              Adicione um novo documento exigido para este passo
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="create-document-name">Nome do Documento</Label>
              <Input
                id="create-document-name"
                value={documentName}
                onChange={(e) => setDocumentName(e.target.value)}
                placeholder="Ex: RG do Cliente"
              />
            </div>
            <div className="flex items-center space-x-2">
              <Switch
                id="create-is-required"
                checked={isRequired}
                onCheckedChange={setIsRequired}
              />
              <Label htmlFor="create-is-required">Obrigatório</Label>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsCreateDialogOpen(false);
                setDocumentName("");
                setIsRequired(false);
              }}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleCreate}
              disabled={createMutation.isPending || !documentName.trim()}
            >
              {createMutation.isPending ? "Adicionando..." : "Adicionar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog
        open={!!editingDocument}
        onOpenChange={(open) => !open && setEditingDocument(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Documento</DialogTitle>
            <DialogDescription>
              Edite as informações do documento
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-document-name">Nome do Documento</Label>
              <Input
                id="edit-document-name"
                value={documentName}
                onChange={(e) => setDocumentName(e.target.value)}
                placeholder="Ex: RG do Cliente"
              />
            </div>
            <div className="flex items-center space-x-2">
              <Switch
                id="edit-is-required"
                checked={isRequired}
                onCheckedChange={setIsRequired}
              />
              <Label htmlFor="edit-is-required">Obrigatório</Label>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditingDocument(null);
                setDocumentName("");
                setIsRequired(false);
              }}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleUpdate}
              disabled={updateMutation.isPending || !documentName.trim()}
            >
              {updateMutation.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
