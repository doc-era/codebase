"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2, FileSignature } from "lucide-react";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useSignDocumentMutation } from "@/hooks/api/signatures/use-sign-document.mutation";
import { toast } from "sonner";

const signDocumentSchema = z.object({
  email: z.string().email("Email inválido"),
  password: z.string().min(1, "Senha é obrigatória"),
});

type SignDocumentFormData = z.infer<typeof signDocumentSchema>;

interface SignDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  signatureRequestId: string;
  signerId: string;
  documentName: string;
}

export function SignDocumentDialog({
  open,
  onOpenChange,
  organizationId,
  signatureRequestId,
  signerId,
  documentName,
}: SignDocumentDialogProps) {
  const signMutation = useSignDocumentMutation({
    organizationId,
    signatureRequestId,
    signerId,
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
  } = useForm<SignDocumentFormData>({
    resolver: zodResolver(signDocumentSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  // Get user email from localStorage on mount
  useEffect(() => {
    if (open) {
      const userStr = localStorage.getItem("user");
      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          setValue("email", user.email);
        } catch (error) {
          console.error("Error parsing user from localStorage", error);
        }
      }
    }
  }, [open, setValue]);

  const onSubmit = async (data: SignDocumentFormData) => {
    try {
      await signMutation.mutateAsync({
        email: data.email,
        password: data.password,
      });
      toast.success("Documento assinado com sucesso!");
      onOpenChange(false);
      reset();
    } catch (error) {
      console.error("Failed to sign document:", error);
    }
  };

  const handleClose = () => {
    if (!signMutation.isPending) {
      onOpenChange(false);
      reset();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSignature className="h-5 w-5" />
            Assinar Documento
          </DialogTitle>
          <DialogDescription>
            Para assinar &quot;{documentName}&quot;, confirme seus dados de acesso.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              {...register("email")}
              placeholder="seu@email.com"
              disabled={signMutation.isPending}
            />
            {errors.email && (
              <p className="text-sm text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <Input
              id="password"
              type="password"
              {...register("password")}
              placeholder="Digite sua senha"
              disabled={signMutation.isPending}
            />
            {errors.password && (
              <p className="text-sm text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          {signMutation.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                Erro ao assinar documento. Verifique suas credenciais e tente
                novamente.
              </AlertDescription>
            </Alert>
          )}

          <Alert>
            <AlertDescription className="text-sm">
              Ao assinar este documento, você confirma que leu e concorda com seu
              conteúdo. Esta ação não pode ser desfeita.
            </AlertDescription>
          </Alert>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={signMutation.isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={signMutation.isPending}>
              {signMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Assinar Documento
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

