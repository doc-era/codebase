"use client";

import { useState, useEffect, useMemo } from "react";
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
import { Button, InlineError } from "@/components/de";
import { dialogClass, dialogTitleClass, inputClass } from "./ui";
import { useServiceFlowsListQuery } from "@/hooks/api/service-flows/use-service-flows-list.query";
import { useCreateCustomerServiceFlowMutation } from "@/hooks/api/customer-service-flows/use-create-customer-service-flow.mutation";
import { useCustomerQuery } from "@/hooks/api/customers/use-customer.query";

const createCustomerServiceFlowSchema = (t: Translate) =>
  z.object({
    serviceFlowId: z.string().min(1, t("customers.customerFlows.createDialog.serviceRequired")),
    name: z.string().optional(),
  });

type CreateCustomerServiceFlowFormData = z.infer<ReturnType<typeof createCustomerServiceFlowSchema>>;

interface CreateCustomerServiceFlowDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  customerId: string;
}

export function CreateCustomerServiceFlowDialog({
  open,
  onOpenChange,
  organizationId,
  customerId,
}: CreateCustomerServiceFlowDialogProps) {
  const t = useTranslations();
  const schema = useMemo(() => createCustomerServiceFlowSchema(t), [t]);
  const [defaultName, setDefaultName] = useState("");

  const { data: customer } = useCustomerQuery(organizationId, customerId, !!customerId);
  const {
    data: serviceFlowsData,
    isError: serviceFlowsFailed,
    refetch: retryServiceFlows,
    isRefetching: isRetryingServiceFlows,
  } = useServiceFlowsListQuery(organizationId, {
    isActive: true,
  });
  const createMutation = useCreateCustomerServiceFlowMutation({
    organizationId,
    customerId,
  });

  const form = useForm<CreateCustomerServiceFlowFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      serviceFlowId: "",
      name: "",
    },
  });

  const selectedServiceFlowId = form.watch("serviceFlowId");

  // Generate default name when service flow is selected
  useEffect(() => {
    if (customer && selectedServiceFlowId) {
      const selectedServiceFlow = serviceFlowsData?.data.find(
        (sf) => sf.id === selectedServiceFlowId
      );
      if (selectedServiceFlow) {
        const generatedName = `${customer.name} - ${selectedServiceFlow.name}`;
        setDefaultName(generatedName);
        form.setValue("name", generatedName);
      }
    }
  }, [selectedServiceFlowId, customer, serviceFlowsData, form]);

  const onSubmit = (data: CreateCustomerServiceFlowFormData) => {
    createMutation.mutate(
      {
        serviceFlowId: data.serviceFlowId,
        name: data.name || defaultName,
      },
      {
        onSuccess: () => {
          form.reset();
          onOpenChange(false);
        },
      }
    );
  };

  const serviceFlows = serviceFlowsData?.data || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>{t("customers.customerFlows.createDialog.title")}</DialogTitle>
          <DialogDescription>
            {t("customers.customerFlows.createDialog.description")}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="serviceFlowId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("customers.customerFlows.createDialog.service")}</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                  >
                    <FormControl>
                      <SelectTrigger className={inputClass}>
                        <SelectValue placeholder={t("customers.customerFlows.createDialog.servicePlaceholder")} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {serviceFlows.map((serviceFlow) => (
                        <SelectItem key={serviceFlow.id} value={serviceFlow.id}>
                          {serviceFlow.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {serviceFlowsFailed && (
                    <InlineError onRetry={retryServiceFlows} retrying={isRetryingServiceFlows}>
                      {t("customers.customerFlows.createDialog.servicesError")}
                    </InlineError>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("customers.customerFlows.createDialog.name")}</FormLabel>
                  <FormControl>
                    <Input
 className={inputClass}
                      {...field}
                      placeholder={t("customers.customerFlows.createDialog.namePlaceholder")}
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
                onClick={() => {
                  form.reset();
                  onOpenChange(false);
                }}
              >
                {t("customers.customerFlows.createDialog.cancel")}
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={createMutation.isPending || !selectedServiceFlowId}
              >
                {createMutation.isPending ? t("customers.customerFlows.createDialog.hiring") : t("customers.customerFlows.createDialog.hire")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

