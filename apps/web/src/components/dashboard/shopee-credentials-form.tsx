"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Eye, EyeOff, Save, Trash2, Edit3 } from "lucide-react";
import { useCreateShopeeCredentials } from "@/hooks/api/shopee/create-credentials.mutation";
import { useDeleteShopeeCredentials } from "@/hooks/api/shopee/delete-credentials.mutation";
import { useGetShopeeCredentials } from "@/hooks/api/shopee/get-credentials.query";

export function ShopeeCredentialsForm() {
  const [appId, setAppId] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const { data: existingCredentials, isLoading: isLoadingCredentials } =
    useGetShopeeCredentials();
  const createCredentials = useCreateShopeeCredentials();
  const deleteCredentials = useDeleteShopeeCredentials();

  // Update form when credentials are loaded
  useEffect(() => {
    if (existingCredentials) {
      setAppId(existingCredentials.appId);
      setAppSecret(""); // Don't show existing secret
      setIsEditing(false);
    }
  }, [existingCredentials]);

  const handleSave = async () => {
    if (!appId.trim() || !appSecret.trim()) {
      return;
    }

    await createCredentials.mutateAsync({
      appId: appId.trim(),
      appSecret: appSecret.trim(),
    });

    // Reset form after successful creation
    setAppSecret("");
    setIsEditing(false);
  };

  const handleDelete = async () => {
    if (existingCredentials) {
      await deleteCredentials.mutateAsync(existingCredentials.id);
      setAppId("");
      setAppSecret("");
      setIsEditing(false);
    }
  };

  const handleEdit = () => {
    setIsEditing(true);
    setAppSecret("");
  };

  const handleCancel = () => {
    if (existingCredentials) {
      setAppId(existingCredentials.appId);
      setAppSecret("");
      setIsEditing(false);
    } else {
      setAppId("");
      setAppSecret("");
    }
  };

  const isLoading =
    createCredentials.isPending ||
    deleteCredentials.isPending ||
    isLoadingCredentials;
  const hasCredentials = !!existingCredentials;
  const canSave = appId.trim() && appSecret.trim() && !isLoading;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center">
            <span className="text-orange-600 font-bold text-sm">S</span>
          </div>
          Shopee API
        </CardTitle>
        <CardDescription>
          Configure suas credenciais da API do Shopee para conectar sua conta
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {hasCredentials && !isEditing ? (
          // View mode - show existing credentials
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="existing-app-id">App ID</Label>
              <Input
                id="existing-app-id"
                value={appId}
                disabled
                className="bg-muted"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="existing-app-secret">App Secret</Label>
              <Input
                id="existing-app-secret"
                value="••••••••••••••••"
                disabled
                className="bg-muted"
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={handleEdit}
                disabled={isLoading}
                className="flex items-center gap-2"
              >
                <Edit3 className="h-4 w-4" />
                Editar
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="destructive"
                    disabled={isLoading}
                    className="flex items-center gap-2"
                  >
                    <Trash2 className="h-4 w-4" />
                    Excluir
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Excluir credenciais do Shopee
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      Tem certeza que deseja excluir suas credenciais do Shopee?
                      Esta ação não pode ser desfeita.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleDelete}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Excluir
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        ) : (
          // Edit mode - show form
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="app-id">App ID</Label>
              <Input
                id="app-id"
                type="text"
                placeholder="Digite seu App ID do Shopee"
                value={appId}
                onChange={(e) => setAppId(e.target.value)}
                disabled={isLoading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="app-secret">App Secret</Label>
              <div className="relative">
                <Input
                  id="app-secret"
                  type={showSecret ? "text" : "password"}
                  placeholder="Digite seu App Secret do Shopee"
                  value={appSecret}
                  onChange={(e) => setAppSecret(e.target.value)}
                  disabled={isLoading}
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowSecret(!showSecret)}
                  disabled={isLoading}
                >
                  {showSecret ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={handleSave}
                disabled={!canSave}
                className="flex items-center gap-2"
              >
                <Save className="h-4 w-4" />
                {hasCredentials ? "Atualizar" : "Salvar"}
              </Button>
              {hasCredentials && (
                <Button
                  variant="outline"
                  onClick={handleCancel}
                  disabled={isLoading}
                >
                  Cancelar
                </Button>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
