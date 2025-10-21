"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2, FilePlus } from "lucide-react";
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
import { useCurrentMemberDepartmentsQuery } from "@/hooks/api/organizations/departments/use-current-member-departments.query";
import { useCreateDocumentMutation } from "@/hooks/api/documents/use-create-document.mutation";
import { useUploadFileMutation } from "@/hooks/api/storage/use-upload-file.mutation";
import { DocumentUploadDropzone } from "./DocumentUploadDropzone";
import {
  DocumentDatesManager,
  DocumentDateInput,
} from "./DocumentDatesManager";
import { toast } from "sonner";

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
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [documentDates, setDocumentDates] = useState<DocumentDateInput[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<CreateDocumentFormData>({
    resolver: zodResolver(createDocumentSchema),
  });

  const { data: departmentsData, isLoading: isLoadingDepartments } =
    useCurrentMemberDepartmentsQuery({
      organizationId,
      enabled: open,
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
        storageFileId: uploadResult.id,
        dates: documentDates.length > 0 ? documentDates : undefined,
      });

      // Success
      reset();
      setSelectedDepartments([]);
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
            Novo Documento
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
                "Criar Documento"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
