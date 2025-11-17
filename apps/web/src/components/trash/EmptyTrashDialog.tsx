"use client";

import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useEmptyTrashMutation } from "@/hooks/api/documents/trash";
import { Trash2 } from "lucide-react";

interface EmptyTrashDialogProps {
  organizationId: string;
}

export function EmptyTrashDialog({ organizationId }: EmptyTrashDialogProps) {
  const [open, setOpen] = useState(false);
  const emptyTrashMutation = useEmptyTrashMutation({ organizationId });

  const handleEmptyTrash = () => {
    emptyTrashMutation.mutate();
    setOpen(false);
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" size="sm" className="shadow-sm transition-all duration-200 hover:shadow-md">
          <Trash2 className="mr-2 h-4 w-4" />
          Esvaziar Lixeira
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Esvaziar Lixeira</AlertDialogTitle>
          <AlertDialogDescription>
            Esta ação irá excluir permanentemente todos os itens da lixeira.
            Esta ação não pode ser desfeita.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleEmptyTrash}
            className="bg-destructive hover:bg-destructive/90"
            disabled={emptyTrashMutation.isPending}
          >
            {emptyTrashMutation.isPending
              ? "Esvaziando..."
              : "Esvaziar Lixeira"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
