"use client";

import { useState } from "react";
import { Loader2, Mail, Trash2, UserPlus } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { useInvitationsQuery } from "@/hooks/api/organizations/use-invitations.query";
import { useCancelInvitationMutation } from "@/hooks/api/organizations/use-cancel-invitation.mutation";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AxiosError } from "axios";

type PendingInvitationsProps = {
  orgId: string;
};

export function PendingInvitations({ orgId }: PendingInvitationsProps) {
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const { data, isLoading, error } = useInvitationsQuery(orgId, "pending");
  const cancelMutation = useCancelInvitationMutation(orgId);

  const handleCancelInvitation = () => {
    if (!cancellingId) return;

    cancelMutation.mutate(cancellingId, {
      onSuccess: () => {
        setCancellingId(null);
      },
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          Erro ao carregar convites: {error.message}
        </AlertDescription>
      </Alert>
    );
  }

  const invitations = data?.invitations || [];

  if (invitations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="rounded-full bg-muted p-3 mb-4">
          <UserPlus className="h-6 w-6 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-semibold mb-1">Nenhum convite pendente</h3>
        <p className="text-sm text-muted-foreground">
          Convites enviados aparecerão aqui
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Conjunto de Permissões</TableHead>
              <TableHead>Convidado por</TableHead>
              <TableHead>Data</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invitations.map((invitation) => (
              <TableRow key={invitation.id}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{invitation.email}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="secondary">
                    {invitation.permissionSet.name}
                  </Badge>
                </TableCell>
                <TableCell>
                  {invitation.invitedBy.firstName}{" "}
                  {invitation.invitedBy.lastName}
                </TableCell>
                <TableCell>
                  {new Date(invitation.createdAt).toLocaleDateString("pt-BR")}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCancellingId(invitation.id)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <AlertDialog
        open={!!cancellingId}
        onOpenChange={(open) => !open && setCancellingId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar convite?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. O destinatário não poderá mais
              usar este convite para entrar na organização.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {cancelMutation.error && (
            <Alert variant="destructive">
              <AlertDescription>
                {(cancelMutation.error as AxiosError<{ message: string }>)
                  ?.response?.data?.message || cancelMutation.error.message}
              </AlertDescription>
            </Alert>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelMutation.isPending}>
              Voltar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancelInvitation}
              disabled={cancelMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {cancelMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Cancelando...
                </>
              ) : (
                "Cancelar Convite"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
