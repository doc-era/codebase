"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="name">Nome do Produto*</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Plano Premium"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Descrição*</Label>
          <Textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descrição detalhada do produto..."
            required
            rows={4}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="slug">Slug*</Label>
            {!product && (
              <button
                type="button"
                onClick={() => setAutoSlug(!autoSlug)}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                {autoSlug ? "✓ Auto-gerado" : "Gerar automático"}
              </button>
            )}
          </div>
          <Input
            id="slug"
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
          <p className="text-xs text-muted-foreground">
            Apenas letras minúsculas, números e hífens
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="price">Preço*</Label>
            <Input
              id="price"
              type="number"
              step="0.01"
              min="0"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="99.90"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="currency">Moeda*</Label>
            <Select value={currency} onValueChange={setCurrency}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="BRL">BRL - Real</SelectItem>
                <SelectItem value="USD">USD - Dólar</SelectItem>
                <SelectItem value="EUR">EUR - Euro</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center justify-between p-4 border rounded-lg">
          <div className="space-y-0.5">
            <Label htmlFor="isAvailable">Disponível para aquisição</Label>
            <p className="text-sm text-muted-foreground">
              Produto visível na listagem pública
            </p>
          </div>
          <Switch
            id="isAvailable"
            checked={isAvailable}
            onCheckedChange={setIsAvailable}
          />
        </div>
      </div>

      <div className="flex gap-3 justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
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
