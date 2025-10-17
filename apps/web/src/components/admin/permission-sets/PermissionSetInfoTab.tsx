"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Edit2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";

const formSchema = z.object({
  name: z
    .string()
    .min(3, "Nome deve ter pelo menos 3 caracteres")
    .max(100, "Nome não pode exceder 100 caracteres"),
  description: z
    .string()
    .min(3, "Descrição deve ter pelo menos 3 caracteres")
    .max(255, "Descrição não pode exceder 255 caracteres"),
  isActive: z.boolean(),
});

type FormData = z.infer<typeof formSchema>;

type PermissionSet = {
  name: string;
  description: string;
  isActive: boolean;
};

interface PermissionSetInfoTabProps {
  permissionSet: PermissionSet;
  onUpdate: (data: FormData) => void;
  isUpdating: boolean;
}

export function PermissionSetInfoTab({
  permissionSet,
  onUpdate,
  isUpdating,
}: PermissionSetInfoTabProps) {
  const [isEditing, setIsEditing] = useState(false);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    values: {
      name: permissionSet.name,
      description: permissionSet.description,
      isActive: permissionSet.isActive,
    },
  });

  const onSubmit = (data: FormData) => {
    onUpdate(data);
    setIsEditing(false);
  };

  const handleCancel = () => {
    form.reset();
    setIsEditing(false);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Informações Básicas</CardTitle>
            <CardDescription>
              Edite o nome, descrição e status deste conjunto
            </CardDescription>
          </div>
          {!isEditing && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(true)}
            >
              <Edit2 className="mr-2 h-4 w-4" />
              Editar
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {isEditing ? (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Descrição</FormLabel>
                    <FormControl>
                      <Textarea {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Ativo</FormLabel>
                      <FormDescription>
                        Desative para impedir que este conjunto seja aplicado
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <div className="flex gap-4 justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCancel}
                  disabled={isUpdating}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={isUpdating}>
                  {isUpdating ? "Salvando..." : "Salvar Alterações"}
                </Button>
              </div>
            </form>
          </Form>
        ) : (
          <div className="space-y-4">
            <div>
              <div className="text-sm font-medium mb-1">Nome</div>
              <div className="text-sm text-muted-foreground">
                {permissionSet.name}
              </div>
            </div>
            <Separator />
            <div>
              <div className="text-sm font-medium mb-1">Descrição</div>
              <div className="text-sm text-muted-foreground">
                {permissionSet.description}
              </div>
            </div>
            <Separator />
            <div>
              <div className="text-sm font-medium mb-1">Status</div>
              <Badge variant={permissionSet.isActive ? "default" : "secondary"}>
                {permissionSet.isActive ? "Ativo" : "Inativo"}
              </Badge>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
