"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Type, Upload, PenTool } from "lucide-react";
import { TextSignatureTab } from "./TextSignatureTab";
import { UploadSignatureTab } from "./UploadSignatureTab";
import { DrawSignatureTab } from "./DrawSignatureTab";

interface CreateSignatureCardProps {
  onCreateText: (data: { name: string; font: string }) => Promise<void>;
  onCreateUpload: (file: File) => Promise<void>;
  onCreateDraw: (drawData: string) => Promise<void>;
  isCreating: boolean;
}

export function CreateSignatureCard({
  onCreateText,
  onCreateUpload,
  onCreateDraw,
  isCreating,
}: CreateSignatureCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Criar Nova Assinatura</CardTitle>
        <CardDescription>
          Escolha um método para criar sua assinatura
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="text" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="text">
              <Type className="h-4 w-4 mr-2" />
              Texto
            </TabsTrigger>
            <TabsTrigger value="upload">
              <Upload className="h-4 w-4 mr-2" />
              Upload
            </TabsTrigger>
            <TabsTrigger value="draw">
              <PenTool className="h-4 w-4 mr-2" />
              Desenhar
            </TabsTrigger>
          </TabsList>

          <TextSignatureTab onCreate={onCreateText} isCreating={isCreating} />
          <UploadSignatureTab
            onCreate={onCreateUpload}
            isCreating={isCreating}
          />
          <DrawSignatureTab onCreate={onCreateDraw} isCreating={isCreating} />
        </Tabs>
      </CardContent>
    </Card>
  );
}
