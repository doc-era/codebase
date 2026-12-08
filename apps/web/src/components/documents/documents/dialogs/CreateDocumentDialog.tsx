"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2, FilePlus, Check, Plus, X } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { InlineError } from "@/components/de";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useCurrentMemberDepartmentsQuery } from "@/hooks/api/organizations/departments/use-current-member-departments.query";
import { useCreateDocumentMutation } from "@/hooks/api/documents/use-create-document.mutation";
import { useUploadFileMutation } from "@/hooks/api/storage/use-upload-file.mutation";
import { useListDocumentTypesQuery } from "@/hooks/api/documents/document-types/use-list-document-types.query";
import { DocumentType } from "@/types/document";
import { DocumentUploadDropzone } from "../DocumentUploadDropzone";
import {
  DocumentDatesManager,
  DocumentDateInput,
} from "../../dates/DocumentDatesManager";
import { toast } from "sonner";
import { WorkflowsFeatureGate } from "@/components/workflows/WorkflowsFeatureGate";

const createDocumentSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório").max(255, "Nome muito longo"),
  description: z.string().optional(),
});

type CreateDocumentFormData = z.infer<typeof createDocumentSchema>;

interface CreateDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  folderId?: string;
}

export function CreateDocumentDialog({
  open,
  onOpenChange,
  organizationId,
  folderId,
}: CreateDocumentDialogProps) {
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [selectedDocumentTypes, setSelectedDocumentTypes] = useState<string[]>(
    []
  );
  const [documentTypesOpen, setDocumentTypesOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [documentDates, setDocumentDates] = useState<DocumentDateInput[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    getValues,
  } = useForm<CreateDocumentFormData>({
    resolver: zodResolver(createDocumentSchema),
  });

  useEffect(() => {
    if (!selectedFile) {
      return;
    }

    if (getValues("name") === "") {
      // Drop only the extension: "Captura 13.11.28.png" → "Captura 13.11.28"
      setValue("name", selectedFile.name.replace(/\.[^.]+$/, "") || selectedFile.name);
    }
  }, [selectedFile, setValue, getValues]);

  const {
    data: departmentsData,
    isLoading: isLoadingDepartments,
    isError: departmentsFailed,
    refetch: refetchDepartments,
    isRefetching: isRefetchingDepartments,
  } = useCurrentMemberDepartmentsQuery({
    organizationId,
    enabled: open,
  });
  const departmentsLoadFailed = departmentsFailed && !departmentsData;

  const {
    data: documentTypesData,
    isError: documentTypesFailed,
    refetch: refetchDocumentTypes,
    isRefetching: isRefetchingDocumentTypes,
  } = useListDocumentTypesQuery({
    organizationId,
    page: 1,
    limit: 100,
  });

  const uploadMutation = useUploadFileMutation({
    organizationId,
    folder: "documents",
  });
  const createMutation = useCreateDocumentMutation({ organizationId });

  const handleToggleDepartment = (departmentId: string) => {
    setSelectedDepartments((prev) =>
      prev.includes(departmentId)
        ? prev.filter((id) => id !== departmentId)
        : [...prev, departmentId]
    );
  };

  const onSubmit = async (data: CreateDocumentFormData) => {
    if (!selectedFile) {
      toast.error("Selecione um arquivo para fazer upload");
      return;
    }

    try {
      setIsUploading(true);

      // Step 1: Upload file
      const uploadResult = await uploadMutation.mutateAsync(selectedFile);

      // Step 2: Create document with storage file ID
      await createMutation.mutateAsync({
        name: data.name,
        description: data.description,
        folderId,
        departmentIds:
          selectedDepartments.length > 0 ? selectedDepartments : undefined,
        documentTypeIds:
          selectedDocumentTypes.length > 0 ? selectedDocumentTypes : undefined,
        storageFileId: uploadResult.id,
        dates: documentDates.length > 0 ? documentDates : undefined,
      });

      // Success
      reset();
      setSelectedDepartments([]);
      setSelectedDocumentTypes([]);
      setSelectedFile(null);
      setDocumentDates([]);
      onOpenChange(false);
    } catch {
      // Error is handled by mutations
    } finally {
      setIsUploading(false);
    }
  };

  const handleClose = () => {
    if (!isUploading && !createMutation.isPending) {
      reset();
      setSelectedDepartments([]);
      setSelectedDocumentTypes([]);
      setSelectedFile(null);
      setDocumentDates([]);
      onOpenChange(false);
    }
  };

  const isPending = isUploading || createMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FilePlus className="h-5 w-5" />
            Novo documento
          </DialogTitle>
          <DialogDescription>
            Faça upload de um arquivo e crie um novo documento.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {(createMutation.isError || uploadMutation.isError) && (
            <Alert variant="destructive">
              <AlertDescription>
                Erro ao criar documento. Tente novamente.
              </AlertDescription>
            </Alert>
          )}

          {/* Upload Dropzone */}
          <div className="space-y-2">
            <Label>
              Arquivo <span className="text-destructive">*</span>
            </Label>
            <DocumentUploadDropzone
              file={selectedFile}
              onFileSelect={setSelectedFile}
              disabled={isPending}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">
              Nome <span className="text-destructive">*</span>
            </Label>
            <Input
              id="name"
              placeholder="Nome do documento"
              {...register("name")}
              className={errors.name ? "border-destructive" : ""}
              disabled={isPending}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descrição</Label>
            <Textarea
              id="description"
              placeholder="Descreva o conteúdo deste documento (opcional)"
              rows={3}
              {...register("description")}
              disabled={isPending}
            />
            {errors.description && (
              <p className="text-sm text-destructive">
                {errors.description.message}
              </p>
            )}
          </div>

          {(isLoadingDepartments ||
            departmentsLoadFailed ||
            (departmentsData?.departments &&
              departmentsData.departments.length > 0)) && (
            <div className="space-y-3">
              <Label>Departamentos (opcional)</Label>
              <p className="text-xs text-muted-foreground">
                Selecione os departamentos que terão acesso a este documento. Se
                nenhum for selecionado, as permissões serão baseadas na pasta
                pai.
              </p>

              {isLoadingDepartments ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : departmentsLoadFailed ? (
                <InlineError onRetry={refetchDepartments} retrying={isRefetchingDepartments}>
                  Não foi possível carregar os departamentos.
                </InlineError>
              ) : (
                <div className="space-y-2 max-h-[200px] overflow-y-auto border rounded-md p-3">
                  {departmentsData?.departments.map((department) => (
                    <div
                      key={department.id}
                      className="flex items-center space-x-2"
                    >
                      <Checkbox
                        id={department.id}
                        checked={selectedDepartments.includes(department.id)}
                        onCheckedChange={() =>
                          handleToggleDepartment(department.id)
                        }
                        disabled={isPending}
                      />
                      <Label
                        htmlFor={department.id}
                        className="text-sm font-normal cursor-pointer flex-1"
                      >
                        {department.name}
                        {department.description && (
                          <span className="text-xs text-muted-foreground block">
                            {department.description}
                          </span>
                        )}
                      </Label>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <WorkflowsFeatureGate orgId={organizationId}>
            <div className="space-y-3">
              <Label>Tipos de documento (opcional)</Label>
              <p className="text-xs text-muted-foreground">
                Selecione os tipos que classificam este documento.
              </p>

              <Popover
                open={documentTypesOpen}
                onOpenChange={setDocumentTypesOpen}
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    className="w-full justify-between"
                    type="button"
                    disabled={isPending}
                  >
                    {selectedDocumentTypes.length > 0
                      ? `${selectedDocumentTypes.length} tipo(s) selecionado(s)`
                      : "Selecione tipos de documento"}
                    <Plus className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-full p-0">
                  <Command>
                    <CommandInput placeholder="Buscar tipo de documento..." />
                    <CommandEmpty>Nenhum tipo encontrado.</CommandEmpty>
                    <CommandGroup>
                      {documentTypesData?.documentTypes.map(
                        (docType: DocumentType) => (
                          <CommandItem
                            key={docType.id}
                            onSelect={() => {
                              setSelectedDocumentTypes((prev) =>
                                prev.includes(docType.id)
                                  ? prev.filter((id) => id !== docType.id)
                                  : [...prev, docType.id]
                              );
                            }}
                          >
                            <Check
                              className={`mr-2 h-4 w-4 ${
                                selectedDocumentTypes.includes(docType.id)
                                  ? "opacity-100"
                                  : "opacity-0"
                              }`}
                            />
                            {docType.name}
                          </CommandItem>
                        )
                      )}
                    </CommandGroup>
                  </Command>
                </PopoverContent>
              </Popover>

              {documentTypesFailed && !documentTypesData && (
                <InlineError onRetry={refetchDocumentTypes} retrying={isRefetchingDocumentTypes}>
                  Não foi possível carregar os tipos de documento.
                </InlineError>
              )}

              {selectedDocumentTypes.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedDocumentTypes.map((typeId) => {
                    const docType = documentTypesData?.documentTypes.find(
                      (dt: DocumentType) => dt.id === typeId
                    );
                    return (
                      <Badge key={typeId} variant="secondary">
                        {docType?.name || typeId}
                        <button
                          aria-label={`Remover ${docType?.name || typeId}`}
                          type="button"
                          onClick={() =>
                            setSelectedDocumentTypes((prev) =>
                              prev.filter((id) => id !== typeId)
                            )
                          }
                          className="ml-2"
                          disabled={isPending}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    );
                  })}
                </div>
              )}
            </div>
          </WorkflowsFeatureGate>

          <DocumentDatesManager
            dates={documentDates}
            onChange={setDocumentDates}
            disabled={isPending}
          />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending || !selectedFile}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {isUploading ? "Fazendo upload..." : "Criando..."}
                </>
              ) : (
                "Criar documento"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
