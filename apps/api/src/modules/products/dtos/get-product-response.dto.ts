import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ProductFileDto {
  @ApiProperty({ description: 'File ID' })
  id: string;

  @ApiProperty({ description: 'File URL' })
  url: string;

  @ApiProperty({ description: 'Whether this is the primary image' })
  isPrimary: boolean;

  @ApiProperty({ description: 'File order for display' })
  fileOrder: number;

  @ApiPropertyOptional({ description: 'Original filename' })
  originalFilename?: string;

  @ApiProperty({ description: 'MIME type' })
  mimeType: string;

  @ApiProperty({ description: 'File size in bytes' })
  size: number;
}

export class GetProductResponseDto {
  @ApiProperty({ description: 'Product ID' })
  id: string;

  @ApiProperty({ description: 'Shopee item ID' })
  shopeeItemId: string;

  @ApiProperty({ description: 'Shopee shop ID' })
  shopeeShopId: string;

  @ApiProperty({ description: 'Product name' })
  productName: string;

  @ApiProperty({ description: 'Minimum price' })
  priceMin: number;

  @ApiProperty({ description: 'Maximum price' })
  priceMax: number;

  @ApiPropertyOptional({ description: 'Product link on Shopee' })
  productLink?: string;

  @ApiProperty({ description: 'Full Shopee API response data' })
  shopeeMetadata: Record<string, any>;

  @ApiProperty({ description: 'Product files/images', type: [ProductFileDto] })
  files: ProductFileDto[];

  @ApiProperty({ description: 'Creation date' })
  createdAt: Date;

  @ApiProperty({ description: 'Last update date' })
  updatedAt: Date;
}
