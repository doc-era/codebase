"use client";

import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { parseDate } from "@/lib/baseUtils";
import { DocumentDate } from "@/types/document";
import { useResolveDocumentDateMutation } from "@/hooks/api/documents/dates/use-resolve-document-date.mutation";

interface ResolveDateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: DocumentDate | null;
  organizationId: string;
  documentId: string;
}

export function ResolveDateDialog({
  open,
  onOpenChange,
  date,
  organizationId,
  documentId,
}: ResolveDateDialogProps) {
  const [resolved, setResolved] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState("");

  const resolveMutation = useResolveDocumentDateMutation({
    organizationId,
    documentId,
    dateId: date?.id || "",
  });

  console.log(date?.resolved, "resolved");
  // Reset form when dialog opens with date data
  useEffect(() => {
    if (open && date) {
      setResolved(date.resolved);
      setResolutionNotes(date.resolutionNotes || "");
    }
  }, [open, date]);

  const handleSubmit = async () => {
    if (!date) return;

    await resolveMutation.mutateAsync({
      resolved: true,
      resolutionNotes: resolutionNotes.trim() || undefined,
    });

    onOpenChange(false);
  };

  const handleCancel = () => {
    onOpenChange(false);
  };

  if (!date) return null;

  const formattedDate = format(parseDate(date.date), "PPP", { locale: ptBR });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Resolver Data: {date.label}</DialogTitle>
          <DialogDescription>
            Gerencie o status de resolução desta data importante.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Data display (read-only) */}
          <div className="space-y-2">
            <Label>Data</Label>
            <div className="px-3 py-2 border rounded-md bg-muted text-sm">
              {formattedDate}
            </div>
          </div>

          {/* Resolved checkbox */}
          <div className="flex items-center space-x-2">
            <Checkbox
              id="resolved"
              checked={resolved}
              onCheckedChange={(checked) => setResolved(checked as boolean)}
              disabled={resolveMutation.isPending}
            />
            <Label
              htmlFor="resolved"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
            >
              Marcar como resolvida
            </Label>
          </div>

          {/* Resolution notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Notas de resolução (opcional)</Label>
            <Textarea
              id="notes"
              placeholder="Ex: Documento renovado, prazo estendido, etc."
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              disabled={resolveMutation.isPending}
              rows={4}
              maxLength={1000}
            />
            <p className="text-xs text-muted-foreground">
              {resolutionNotes.length}/1000 caracteres
            </p>
          </div>

          {/* Show resolution info if already resolved */}
          {date.resolved && date.resolvedBy && (
            <Alert>
              <AlertDescription>
                <strong>Resolvida anteriormente por:</strong>{" "}
                {date.resolvedBy.firstName} {date.resolvedBy.lastName}
                {date.resolvedAt && (
                  <>
                    {" "}
                    em{" "}
                    {format(new Date(date.resolvedAt), "PPP 'às' HH:mm", {
                      locale: ptBR,
                    })}
                  </>
                )}
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleCancel}
            disabled={resolveMutation.isPending}
          >
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={resolveMutation.isPending}>
            {resolveMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Salvando...
              </>
            ) : (
              "Salvar"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
