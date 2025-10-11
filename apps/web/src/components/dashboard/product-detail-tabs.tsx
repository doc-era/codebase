"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { ExternalLink, Calendar, DollarSign, Package } from "lucide-react";
import { Product } from "@/hooks/api/products/get-product.query";
import { ProductImageGallery } from "./product-image-gallery";

interface ProductDetailTabsProps {
  product: Product;
}

export function ProductDetailTabs({ product }: ProductDetailTabsProps) {
  const formatPriceDisplay = (priceMin: number, priceMax: number) => {
    const formatter = new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    });

    if (priceMin === priceMax) {
      return formatter.format(priceMin);
    }

    return `${formatter.format(priceMin)} - ${formatter.format(priceMax)}`;
  };

  const formatDate = (date: string | Date) => {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(date));
  };

  return (
    <Tabs defaultValue="overview" className="w-full">
      <TabsList className="grid w-full grid-cols-4">
        <TabsTrigger value="overview">Visão Geral</TabsTrigger>
        <TabsTrigger value="images">Imagens</TabsTrigger>
        <TabsTrigger value="data">Dados</TabsTrigger>
        <TabsTrigger value="analytics" disabled>
          Analytics
        </TabsTrigger>
      </TabsList>

      {/* Overview Tab */}
      <TabsContent value="overview" className="space-y-6">
        <div className="grid gap-6 md:grid-cols-2">
          {/* Product Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Informações do Produto
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">
                  Nome do Produto
                </label>
                <p className="text-lg font-semibold">{product.productName}</p>
              </div>

              <Separator />

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    ID do Item
                  </label>
                  <p className="font-mono text-sm">{product.shopeeItemId}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    ID da Loja
                  </label>
                  <p className="font-mono text-sm">{product.shopeeShopId}</p>
                </div>
              </div>

              {product.productLink && (
                <>
                  <Separator />
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">
                      Link do Produto
                    </label>
                    <div className="mt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          window.open(product.productLink, "_blank")
                        }
                      >
                        <ExternalLink className="mr-2 h-4 w-4" />
                        Abrir no Shopee
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Pricing Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Informações de Preço
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">
                  {product.priceMin === product.priceMax
                    ? "Preço"
                    : "Faixa de Preço"}
                </label>
                <p className="text-2xl font-bold text-green-600">
                  {formatPriceDisplay(product.priceMin, product.priceMax)}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Timestamps */}
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Informações de Data
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Criado em
                  </label>
                  <p className="text-sm">{formatDate(product.createdAt)}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Atualizado em
                  </label>
                  <p className="text-sm">{formatDate(product.updatedAt)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </TabsContent>

      {/* Images Tab */}
      <TabsContent value="images">
        <Card>
          <CardHeader>
            <CardTitle>Galeria de Imagens</CardTitle>
          </CardHeader>
          <CardContent>
            <ProductImageGallery files={product.files} />
          </CardContent>
        </Card>
      </TabsContent>

      {/* Data Tab */}
      <TabsContent value="data">
        <Card>
          <CardHeader>
            <CardTitle>Dados Completos do Shopee</CardTitle>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="metadata">
                <AccordionTrigger>Metadados do Produto</AccordionTrigger>
                <AccordionContent>
                  <pre className="bg-muted p-4 rounded-lg overflow-auto text-sm">
                    {JSON.stringify(product.shopeeMetadata, null, 2)}
                  </pre>
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="files">
                <AccordionTrigger>Informações dos Arquivos</AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-2">
                    {product.files.map((file) => (
                      <div
                        key={file.id}
                        className="p-3 border rounded-lg space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium">
                            {file.originalFilename ||
                              `Arquivo ${file.fileOrder + 1}`}
                          </span>
                          {file.isPrimary && (
                            <Badge variant="secondary">Principal</Badge>
                          )}
                        </div>
                        <div className="text-sm text-muted-foreground space-y-1">
                          <p>ID: {file.id}</p>
                          <p>Tipo: {file.mimeType}</p>
                          <p>Tamanho: {(file.size / 1024).toFixed(2)} KB</p>
                          <p>Ordem: {file.fileOrder + 1}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Analytics Tab - Placeholder */}
      <TabsContent value="analytics">
        <Card>
          <CardHeader>
            <CardTitle>Analytics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-center h-32 text-muted-foreground">
              <p>Funcionalidade de analytics será implementada em breve</p>
            </div>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
