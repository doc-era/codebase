"use client";

import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Pencil, Check, X, Loader2 } from "lucide-react";
import { useUpdateProduct } from "@/hooks/api/products/update-product.mutation";

interface ProductNameEditProps {
  productId: string;
  productName: string;
  className?: string;
}

export function ProductNameEdit({
  productId,
  productName,
  className = "",
}: ProductNameEditProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(productName);
  const inputRef = useRef<HTMLInputElement>(null);
  const updateProduct = useUpdateProduct();

  // Update editedName when productName prop changes
  useEffect(() => {
    setEditedName(productName);
  }, [productName]);

  // Focus input when entering edit mode
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancel = () => {
    setEditedName(productName);
    setIsEditing(false);
  };

  const handleSave = async () => {
    if (editedName.trim() === "") {
      return;
    }

    if (editedName === productName) {
      setIsEditing(false);
      return;
    }

    try {
      await updateProduct.mutateAsync({
        productId,
        productName: editedName.trim(),
      });
      setIsEditing(false);
    } catch {
      // Error is handled by the mutation hook
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSave();
    } else if (e.key === "Escape") {
      e.preventDefault();
      handleCancel();
    }
  };

  if (isEditing) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <Input
          ref={inputRef}
          value={editedName}
          onChange={(e) => setEditedName(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={updateProduct.isPending}
          className="text-xl md:text-3xl font-bold h-auto py-2"
          placeholder="Nome do produto"
        />
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={handleSave}
            disabled={updateProduct.isPending || editedName.trim() === ""}
            className="h-9 w-9 p-0"
          >
            {updateProduct.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4 text-green-600" />
            )}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={handleCancel}
            disabled={updateProduct.isPending}
            className="h-9 w-9 p-0"
          >
            <X className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex items-center gap-2 group cursor-pointer ${className}`}
      onClick={handleEdit}
    >
      <h1 className="text-xl md:text-3xl font-bold tracking-tight">
        {productName}
      </h1>
      <Button
        size="sm"
        variant="ghost"
        className="h-8 w-8 p-0 opacity-0 group-hover:opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity"
      >
        <Pencil className="h-4 w-4 text-muted-foreground" />
      </Button>
    </div>
  );
}
