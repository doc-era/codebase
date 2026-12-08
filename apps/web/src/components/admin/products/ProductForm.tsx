"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/de";
import { inputClass, textareaClass } from "@/components/customers/ui";
import { FormRow } from "@/components/settings/SettingsSection";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Product } from "@/types/product";

interface ProductFormProps {
  product?: Product;
  onSubmit: (data: {
    name: string;
    description: string;
    slug: string;
    price: number;
    currency: string;
    isAvailable: boolean;
  }) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export function ProductForm({
  product,
  onSubmit,
  onCancel,
  isSubmitting,
}: ProductFormProps) {
  const [name, setName] = useState(product?.name || "");
  const [description, setDescription] = useState(product?.description || "");
  const [slug, setSlug] = useState(product?.slug || "");
  const [price, setPrice] = useState(product?.price?.toString() || "");
  const [currency, setCurrency] = useState(product?.currency || "BRL");
  const [isAvailable, setIsAvailable] = useState(product?.isAvailable ?? true);
  const [autoSlug, setAutoSlug] = useState(!product);

  // Auto-generate slug from name
  useEffect(() => {
    if (autoSlug && name) {
      const generatedSlug = name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      setSlug(generatedSlug);
    }
  }, [name, autoSlug]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      name,
      description,
      slug,
      price: parseFloat(price),
      currency,
      isAvailable,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col">
      <FormRow label="Nome do Produto*" htmlFor="name">
        <input
          id="name"
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex: Plano Premium"
          required
        />
      </FormRow>

      <FormRow label="Descrição*" htmlFor="description">
        <textarea
          id="description"
          className={textareaClass}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descrição detalhada do produto..."
          required
          rows={4}
        />
      </FormRow>

      <FormRow label="Slug*" htmlFor="slug" hint="Apenas letras minúsculas, números e hífens">
        <div className="flex flex-col items-start gap-1.5">
          <input
            id="slug"
            className={cn(inputClass, "font-de-mono")}
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              setAutoSlug(false);
            }}
            placeholder="plano-premium"
            required
            pattern="^[a-z0-9-]+$"
            title="Apenas letras minúsculas, números e hífens"
          />
          {!product && (
            <button
              type="button"
              onClick={() => setAutoSlug(!autoSlug)}
              aria-pressed={autoSlug}
              className="rounded-de-xs text-xs text-de-ink-muted hover:text-de-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring"
            >
              {autoSlug ? "✓ Auto-gerado" : "Gerar automático"}
            </button>
          )}
        </div>
      </FormRow>

      <FormRow label="Preço e moeda*" htmlFor="price">
        <div className="grid grid-cols-2 gap-3">
          <input
            id="price"
            className={inputClass}
            type="number"
            step="0.01"
            min="0"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="99.90"
            required
          />
          <Select value={currency} onValueChange={setCurrency}>
            <SelectTrigger id="currency" aria-label="Moeda" className={inputClass}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="BRL">BRL - Real</SelectItem>
              <SelectItem value="USD">USD - Dólar</SelectItem>
              <SelectItem value="EUR">EUR - Euro</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </FormRow>

      <FormRow label="Disponível para aquisição" htmlFor="isAvailable" hint="Produto visível na listagem pública">
        <Switch id="isAvailable" checked={isAvailable} onCheckedChange={setIsAvailable} />
      </FormRow>

      <div className="flex justify-end gap-2 border-t border-de-border px-6 py-4">
        <Button type="button" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? "Salvando..."
            : product
              ? "Atualizar Produto"
              : "Criar Produto"}
        </Button>
      </div>
    </form>
  );
}
