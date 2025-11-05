"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, Mail, Building2, CheckCircle2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useInvitationQuery } from "@/hooks/api/organizations/use-invitation.query";
import { useAcceptInvitationMutation } from "@/hooks/api/organizations/use-accept-invitation.mutation";
import { AxiosError } from "axios";

type Props = {
  params: Promise<{ token: string }>;
};

export default function InvitationPage({ params }: Props) {
  const { token } = use(params);
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  const { data: invitation, isLoading, error } = useInvitationQuery(token);
  const acceptMutation = useAcceptInvitationMutation();

  useEffect(() => {
    // Check if user is authenticated
    const accessToken = localStorage.getItem("accessToken");
    setIsAuthenticated(!!accessToken);
  }, []);

  const handleAcceptInvitation = () => {
    acceptMutation.mutate(token, {
      onSuccess: (data) => {
        router.push(`/dashboard/${data.organization.id}`);
      },
    });
  };

  const handleCreateAccount = () => {
    router.push(
      `/auth/register?invitation=${token}&email=${encodeURIComponent(invitation!.email)}`
    );
  };

  const handleLogin = () => {
    router.push(`/auth/login?redirect=/invitations/${token}`);
  };

  if (isLoading || isAuthenticated === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-destructive">Convite inválido</CardTitle>
            <CardDescription>
              Este convite não existe ou já foi utilizado.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Alert variant="destructive">
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          </CardContent>
          <CardFooter>
            <Button asChild className="w-full">
              <Link href="/auth/login">Ir para Login</Link>
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  if (!invitation) {
    return null;
  }

  if (invitation.status !== "pending") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Convite não disponível</CardTitle>
            <CardDescription>
              {invitation.status === "accepted"
                ? "Este convite já foi aceito."
                : "Este convite foi cancelado."}
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button asChild className="w-full">
              <Link href="/auth/login">Ir para Login</Link>
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Mail className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="text-2xl">Você foi convidado!</CardTitle>
          <CardDescription>
            {invitation.invitedBy.firstName} {invitation.invitedBy.lastName}{" "}
            convidou você para se juntar à organização
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {acceptMutation.error && (
            <Alert variant="destructive">
              <AlertDescription>
                {(acceptMutation.error as AxiosError<{ message: string }>)
                  ?.response?.data?.message || acceptMutation.error.message}
              </AlertDescription>
            </Alert>
          )}

          <div className="rounded-lg border bg-muted/50 p-4">
            <div className="flex items-center gap-3 mb-3">
              <Building2 className="h-5 w-5 text-primary" />
              <div>
                <p className="font-semibold text-lg">
                  {invitation.organization.name}
                </p>
                <p className="text-sm text-muted-foreground">
                  {invitation.email}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t">
              <span className="text-sm text-muted-foreground">
                Função atribuída:
              </span>
              <Badge variant="secondary">{invitation.permissionSet.name}</Badge>
            </div>
          </div>

          {isAuthenticated ? (
            <div className="space-y-2">
              <Button
                onClick={handleAcceptInvitation}
                disabled={acceptMutation.isPending}
                className="w-full"
                size="lg"
              >
                {acceptMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Aceitando convite...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Aceitar Convite
                  </>
                )}
              </Button>
              <p className="text-xs text-center text-muted-foreground">
                Ao aceitar, você terá acesso à organização com as permissões de{" "}
                {invitation.permissionSet.name}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-center text-muted-foreground mb-4">
                Para aceitar o convite, você precisa criar uma conta ou fazer
                login.
              </p>
              <Button
                onClick={handleCreateAccount}
                className="w-full"
                size="lg"
              >
                <UserPlus className="mr-2 h-4 w-4" />
                Criar Conta
              </Button>
              <Button
                onClick={handleLogin}
                variant="outline"
                className="w-full"
                size="lg"
              >
                Já tenho uma conta
              </Button>
            </div>
          )}
        </CardContent>

        <CardFooter className="text-center text-xs text-muted-foreground">
          Se você não esperava este convite, pode ignorar esta página com
          segurança.
        </CardFooter>
      </Card>
    </div>
  );
}
