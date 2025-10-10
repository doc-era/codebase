# Get Shop Offer List (shofferV2)

Esta implementação segue a documentação oficial da Shopee Affiliate API para o endpoint "Get Offer List" (shofferV2).

## Estrutura

- `query.ts` - Query GraphQL com todos os parâmetros da documentação
- `useCase.ts` - Use case com tipos TypeScript e constantes
- `index.ts` - Exportações para facilitar importações

## Parâmetros Disponíveis

### Query Parameters

| Parâmetro             | Tipo     | Obrigatório | Descrição                    | Exemplo    |
| --------------------- | -------- | ----------- | ---------------------------- | ---------- |
| `shopId`              | `Int64`  | Não         | Buscar por ID da loja        | `84499012` |
| `keyword`             | `String` | Não         | Buscar por nome da loja      | `"dermo"`  |
| `shopType`            | `[Int]`  | Não         | Filtrar por tipo de loja     | `[1,4]`    |
| `isKeySeller`         | `Bool`   | Não         | Filtrar por vendedores-chave | `true`     |
| `sortType`            | `Int`    | Sim         | Tipo de ordenação            | `2`        |
| `sellerCommCoveRatio` | `String` | Não         | Taxa de comissão do vendedor | `"0.123"`  |
| `page`                | `Int`    | Sim         | Número da página             | `2`        |
| `limit`               | `Int`    | Sim         | Itens por página             | `10`       |

### Constantes Disponíveis

#### Shop Type

```typescript
SHOP_TYPE.OFFICIAL_SHOP = 1; // Loja oficial / Shopee Mall
SHOP_TYPE.PREFERRED_SHOP = 2; // Loja preferida (Star)
SHOP_TYPE.PREFERRED_PLUS_SHOP = 4; // Loja preferida (Star+)
```

#### Sort Type

```typescript
SORT_TYPE.LATEST_DESC = 1; // Ordenar por última atualização
SORT_TYPE.HIGHEST_COMMISSION_DESC = 2; // Ordenar por taxa de comissão (maior para menor)
SORT_TYPE.POPULAR_SHOP_DESC = 3; // Ordenar por loja popular (maior para menor)
```

#### Remaining Budget

```typescript
REMAINING_BUDGET.UNLIMITED = 0; // Orçamento ilimitado
REMAINING_BUDGET.VERY_LOW = 1; // Orçamento muito baixo
REMAINING_BUDGET.LOW = 2; // Orçamento baixo
REMAINING_BUDGET.NORMAL = 3; // Orçamento normal
```

## Como Usar

### Via REST API

```bash
GET /shopee/shop-offers?page=1&limit=10&sortType=2&keyword=dermo&shopType=1,4
```

### Via Use Case

```typescript
import {
  GetShopOfferListUseCase,
  SORT_TYPE,
  SHOP_TYPE,
} from './usesCases/getShopOfferList';

// Exemplo de uso
const result = await getShopOfferListUseCase.execute({
  keyword: 'dermo',
  shopType: [SHOP_TYPE.OFFICIAL_SHOP, SHOP_TYPE.PREFERRED_PLUS_SHOP],
  sortType: SORT_TYPE.HIGHEST_COMMISSION_DESC,
  page: 1,
  limit: 10,
  isKeySeller: true,
  sellerCommCoveRatio: '0.123',
});
```

## Estrutura da Resposta

```typescript
{
  shofferV2: {
    nodes: [
      {
        commissionRate: "0.25",
        imageUrl: "https://cf.shopee.co.id/file/...",
        offerLink: "https://shopee.co.id/xXXXXX",
        originalLink: "https://shopee.co.id/shop/19167748",
        shopId: 84499012,
        shopName: "Ikea",
        ratingStar: "3.7",
        shopType: [1,4],
        remainingBudget: 1,
        periodStartTime: 1687712400,
        periodEndTime: 1690822799,
        sellerCommCoveRatio: "0.123",
        bannerInfo: {
          count: 13,
          banners: [
            {
              fileName: "454.jpg",
              imageUrl: "https://cf.shopee.co.id/file/...",
              imageSize: 1747107,
              imageWidth: 6998,
              imageHeight: 3000
            }
          ]
        }
      }
    ],
    pageInfo: {
      page: 2,
      limit: 10,
      hasNextPage: true
    }
  }
}
```

## Documentação Oficial

Esta implementação segue a documentação oficial da Shopee Affiliate API:

- [Get Offer List Documentation](https://affiliate.shopee.com.br/open_api/document?type=authentication)

