"use client";

import Link from "next/link";
import { Edit, Package, Trash2 } from "lucide-react";
import { Badge, PanelEmpty } from "@/components/de";
import { iconButtonClass, tdClass, thClass } from "@/components/customers/ui";
import { Product } from "@/types/product";

interface ProductsTableProps {
  products: Product[];
  onDelete: (product: Product) => void;
}

export function ProductsTable({ products, onDelete }: ProductsTableProps) {
  const formatPrice = (price: number, currency: string) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: currency,
    }).format(price);
  };

  if (products.length === 0) {
    return <PanelEmpty icon={<Package strokeWidth={1.75} />} title="Nenhum produto encontrado" />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={thClass}>Nome</th>
            <th className={thClass}>Slug</th>
            <th className={thClass}>Preço</th>
            <th className={thClass}>Moeda</th>
            <th className={thClass}>Status</th>
            <th className={`${thClass} text-right`}>
              <span className="sr-only">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.id} className="hover:bg-de-surface-hover">
              <td className={`${tdClass} font-medium`}>{product.name}</td>
              <td className={tdClass}>
                <code className="rounded-de-xs bg-de-surface-sunken px-1.5 py-0.5 font-de-mono text-xs text-de-ink-muted">
                  {product.slug}
                </code>
              </td>
              <td className={`${tdClass} font-de-mono tabular-nums`}>{formatPrice(product.price, product.currency)}</td>
              <td className={`${tdClass} text-de-ink-muted`}>{product.currency}</td>
              <td className={tdClass}>
                {product.isAvailable ? (
                  <Badge tone="success">Disponível</Badge>
                ) : (
                  <Badge>Indisponível</Badge>
                )}
              </td>
              <td className={tdClass}>
                <div className="flex items-center justify-end gap-1">
                  <Link
                    href={`/admin/dashboard/products/${product.id}`}
                    aria-label={`Editar produto ${product.name}`}
                    className={iconButtonClass}
                  >
                    <Edit />
                  </Link>
                  <button
                    type="button"
                    aria-label={`Excluir produto ${product.name}`}
                    className={iconButtonClass}
                    onClick={() => onDelete(product)}
                  >
                    <Trash2 />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
