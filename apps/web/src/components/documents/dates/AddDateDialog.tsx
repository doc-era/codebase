"use client";

import { useState, useEffect } from "react";
import { Calendar, Loader2 } from "lucide-react";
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
import { DatePicker } from "@/components/ui/date-picker";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useCreateDocumentDateMutation } from "@/hooks/api/documents/dates/use-create-document-date.mutation";

interface AddDateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  documentId: string;
}

export function AddDateDialog({
  open,
  onOpenChange,
  organizationId,
  documentId,
}: AddDateDialogProps) {
  const [dateLabel, setDateLabel] = useState("");
  const [dateValue, setDateValue] = useState("");

  const createDateMutation = useCreateDocumentDateMutation({
    organizationId,
    documentId,
  });

  // Reset form when dialog closes
  useEffect(() => {
    if (!open) {
      setDateLabel("");
      setDateValue("");
    }
  }, [open]);

  const handleSubmit = async () => {
    if (!dateLabel.trim() || !dateValue) return;

    createDateMutation.mutate(
      {
        label: dateLabel.trim(),
        date: dateValue,
      },
      {
        onSuccess: () => {
          setDateLabel("");
          setDateValue("");
          onOpenChange(false);
        },
      }
    );
  };

  const handleClose = () => {
    if (!createDateMutation.isPending) {
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Adicionar Data Importante
          </DialogTitle>
          <DialogDescription>
            Adicione uma data importante relacionada a este documento.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {createDateMutation.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                Erro ao adicionar data. Tente novamente.
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="date-label">
              Descrição <span className="text-destructive">*</span>
            </Label>
            <Input
              id="date-label"
              value={dateLabel}
              onChange={(e) => setDateLabel(e.target.value)}
              placeholder="Ex: Data de validade, Data de assinatura..."
              disabled={createDateMutation.isPending}
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="date-value">
              Data <span className="text-destructive">*</span>
            </Label>
            <DatePicker
              value={dateValue}
              onChange={setDateValue}
              disabled={createDateMutation.isPending}
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={createDateMutation.isPending}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={
              createDateMutation.isPending ||
              !dateLabel.trim() ||
              !dateValue
            }
          >
            {createDateMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Adicionando...
              </>
            ) : (
              "Adicionar Data"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

