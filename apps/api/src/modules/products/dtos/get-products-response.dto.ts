import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ProductListItemDto {
  @ApiProperty({ description: 'Product ID' })
  id: string;

  @ApiProperty({ description: 'Shopee item ID' })
  shopeeItemId: string;

  @ApiProperty({ description: 'Product name' })
  productName: string;

  @ApiProperty({ description: 'Minimum price' })
  priceMin: number;

  @ApiProperty({ description: 'Maximum price' })
  priceMax: number;

  @ApiPropertyOptional({ description: 'Primary image' })
  primaryImage?: {
    id: string;
    url: string;
  };

  @ApiProperty({ description: 'Creation date' })
  createdAt: Date;
}

export class GetProductsResponseDto {
  @ApiProperty({ description: 'List of products', type: [ProductListItemDto] })
  products: ProductListItemDto[];

  @ApiProperty({ description: 'Total number of products' })
  total: number;

  @ApiProperty({ description: 'Number of products per page' })
  limit: number;

  @ApiProperty({ description: 'Number of products skipped' })
  offset: number;

  @ApiProperty({ description: 'Whether there are more products' })
  hasMore: boolean;
}
