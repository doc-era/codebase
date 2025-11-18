"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { SignatureImageItem } from "./SignatureImageItem";

interface Signature {
  id: string;
  storageFileId: string;
  type: "text" | "upload" | "draw";
  isActive: boolean;
  createdAt: string;
}

interface SignaturesListProps {
  signatures: Signature[];
  isLoading: boolean;
  onSetActive: (id: string) => void;
  onDelete: (id: string) => void;
  isSettingActive: boolean;
  isDeleting: boolean;
}

export function SignaturesList({
  signatures,
  isLoading,
  onSetActive,
  onDelete,
  isSettingActive,
  isDeleting,
}: SignaturesListProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Suas Assinaturas</CardTitle>
        <CardDescription>Gerencie suas assinaturas criadas</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center p-8">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : signatures.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            Nenhuma assinatura criada ainda
          </p>
        ) : (
          <div className="space-y-4">
            {signatures.map((sig) => (
              <SignatureImageItem
                key={sig.id}
                signature={sig}
                onSetActive={onSetActive}
                onDelete={onDelete}
                isSettingActive={isSettingActive}
                isDeleting={isDeleting}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
