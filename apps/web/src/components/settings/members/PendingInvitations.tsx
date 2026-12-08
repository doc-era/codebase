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
      {/* Desktop: Table */}
      <div className="hidden @[900px]:block">
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>E-mail</TableHead>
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
      </div>

      {/* Mobile: Cards */}
      <div className="@[900px]:hidden space-y-3">
        {invitations.map((invitation) => (
          <div key={invitation.id} className="border rounded-lg p-4 space-y-3">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium truncate">
                    {invitation.email}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    Convidado por:
                  </span>
                  <span className="text-sm">
                    {invitation.invitedBy.firstName}{" "}
                    {invitation.invitedBy.lastName}
                  </span>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCancellingId(invitation.id)}
                className="ml-2"
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">
                  Permissões:
                </span>
                <Badge variant="secondary" className="text-xs">
                  {invitation.permissionSet.name}
                </Badge>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Data:</span>
                <span className="text-sm">
                  {new Date(invitation.createdAt).toLocaleDateString("pt-BR")}
                </span>
              </div>
            </div>
          </div>
        ))}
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
                "Cancelar convite"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
