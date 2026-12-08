"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/de";
import { dialogClass, dialogTitleClass, inputClass } from "./ui";
import type { CustomerServiceFlowFinancialEntry } from "@/hooks/api/customer-service-flows/use-customer-service-flow-financial-entries.query";

const formSchema = z.object({
  type: z.enum(["revenue", "cost"]),
  amount: z.string().min(1, "Informe o valor").refine((v) => !Number.isNaN(Number(v)) && Number(v) >= 0, "Valor inválido"),
  currency: z.string().length(3, "Use o código de 3 letras (ex: BRL)"),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data no formato YYYY-MM-DD"),
  description: z.string().max(2000).optional().or(z.literal("")),
  reference: z.string().max(255).optional().or(z.literal("")),
});

type FormData = z.infer<typeof formSchema>;

interface CustomerServiceFlowFinancialEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  customerId: string;
  customerServiceFlowId: string;
  entry?: CustomerServiceFlowFinancialEntry | null;
  onSubmit: (data: {
    type: "revenue" | "cost";
    amount: number;
    currency: string;
    entryDate: string;
    description?: string;
    reference?: string;
  }) => void;
  isPending?: boolean;
}

export function CustomerServiceFlowFinancialEntryDialog({
  open,
  onOpenChange,
  entry,
  onSubmit,
  isPending = false,
}: CustomerServiceFlowFinancialEntryDialogProps) {
  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      type: "revenue",
      amount: "",
      currency: "BRL",
      entryDate: new Date().toISOString().slice(0, 10),
      description: "",
      reference: "",
    },
  });

  useEffect(() => {
    if (open) {
      if (entry) {
        form.reset({
          type: entry.type as "revenue" | "cost",
          amount: entry.amount,
          currency: entry.currency,
          entryDate: entry.entryDate,
          description: entry.description ?? "",
          reference: entry.reference ?? "",
        });
      } else {
        form.reset({
          type: "revenue",
          amount: "",
          currency: "BRL",
          entryDate: new Date().toISOString().slice(0, 10),
          description: "",
          reference: "",
        });
      }
    }
  }, [open, entry, form]);

  const handleSubmit = (data: FormData) => {
    onSubmit({
      type: data.type,
      amount: Number(data.amount),
      currency: data.currency.toUpperCase(),
      entryDate: data.entryDate,
      description: data.description?.trim() || undefined,
      reference: data.reference?.trim() || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`${dialogClass} sm:max-w-md`}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>
            {entry ? "Editar lançamento" : "Adicionar lançamento"}
          </DialogTitle>
          <DialogDescription>
            {entry
              ? "Altere os dados do lançamento financeiro."
              : "Registre um recebimento ou custo desta contratação."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipo</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                  >
                    <FormControl>
                      <SelectTrigger className={inputClass}>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="revenue">Receita</SelectItem>
                      <SelectItem value="cost">Custo</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Valor</FormLabel>
                    <FormControl>
                      <Input
 className={inputClass}
                        type="number"
                        step="0.01"
                        min={0}
                        placeholder="0,00"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="currency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Moeda</FormLabel>
                    <FormControl>
                      <Input
 className={inputClass}
                        placeholder="BRL"
                        maxLength={3}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="entryDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Data</FormLabel>
                  <FormControl>
                    <Input type="date" className={inputClass} {...field} />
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
                  <FormLabel>Descrição (opcional)</FormLabel>
                  <FormControl>
                    <Input
 className={inputClass}
                      placeholder="Ex: Pagamento parcela 1"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="reference"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Referência (opcional)</FormLabel>
                  <FormControl>
                    <Input
 className={inputClass}
                      placeholder="Ex: Fatura, centro de custo"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                onClick={() => onOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" variant="primary" disabled={isPending}>
                {isPending ? "Salvando..." : entry ? "Salvar" : "Adicionar"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
