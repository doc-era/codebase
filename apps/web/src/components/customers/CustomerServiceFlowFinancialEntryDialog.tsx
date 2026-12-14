"use client";

import { useEffect, useMemo } from "react";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";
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

const createFormSchema = (t: Translate) =>
  z.object({
    type: z.enum(["revenue", "cost"]),
    amount: z
      .string()
      .min(1, t("customers.customerFlows.entryDialog.validation.amountRequired"))
      .refine(
        (v) => !Number.isNaN(Number(v)) && Number(v) >= 0,
        t("customers.customerFlows.entryDialog.validation.amountInvalid")
      ),
    currency: z.string().length(3, t("customers.customerFlows.entryDialog.validation.currencyLength")),
    entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, t("customers.customerFlows.entryDialog.validation.dateFormat")),
    description: z.string().max(2000).optional().or(z.literal("")),
    reference: z.string().max(255).optional().or(z.literal("")),
  });

type FormData = z.infer<ReturnType<typeof createFormSchema>>;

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
  const t = useTranslations();
  const schema = useMemo(() => createFormSchema(t), [t]);
  const form = useForm<FormData>({
    resolver: zodResolver(schema),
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
            {entry ? t("customers.customerFlows.entryDialog.editTitle") : t("customers.customerFlows.entryDialog.addTitle")}
          </DialogTitle>
          <DialogDescription>
            {entry
              ? t("customers.customerFlows.entryDialog.editDescription")
              : t("customers.customerFlows.entryDialog.addDescription")}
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
                  <FormLabel>{t("customers.customerFlows.entries.columns.type")}</FormLabel>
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
                      <SelectItem value="revenue">{t("customers.customerFlows.entries.revenue")}</SelectItem>
                      <SelectItem value="cost">{t("customers.customerFlows.entries.cost")}</SelectItem>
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
                    <FormLabel>{t("customers.customerFlows.entries.columns.amount")}</FormLabel>
                    <FormControl>
                      <Input
 className={inputClass}
                        type="number"
                        step="0.01"
                        min={0}
                        placeholder={t("customers.customerFlows.entryDialog.amountPlaceholder")}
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
                    <FormLabel>{t("customers.customerFlows.entryDialog.currency")}</FormLabel>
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
                  <FormLabel>{t("customers.customerFlows.entries.columns.date")}</FormLabel>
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
                  <FormLabel>{t("customers.customerFlows.entryDialog.description")}</FormLabel>
                  <FormControl>
                    <Input
 className={inputClass}
                      placeholder={t("customers.customerFlows.entryDialog.descriptionPlaceholder")}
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
                  <FormLabel>{t("customers.customerFlows.entryDialog.reference")}</FormLabel>
                  <FormControl>
                    <Input
 className={inputClass}
                      placeholder={t("customers.customerFlows.entryDialog.referencePlaceholder")}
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
                {t("customers.customerFlows.entryDialog.cancel")}
              </Button>
              <Button type="submit" variant="primary" disabled={isPending}>
                {isPending ? t("customers.customerFlows.entryDialog.saving") : entry ? t("customers.customerFlows.entryDialog.save") : t("customers.customerFlows.entryDialog.add")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
