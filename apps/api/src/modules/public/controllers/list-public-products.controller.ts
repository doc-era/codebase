import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ListPublicProductsUseCase } from '../useCases/list-public-products.useCase';

@ApiTags('Public')
@Controller('public/products')
export class ListPublicProductsController {
  constructor(
    private readonly listPublicProductsUseCase: ListPublicProductsUseCase,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Listar produtos públicos',
    description:
      'Lista todos os produtos disponíveis para exibição pública (ex: landing page). Não requer autenticação.',
  })
  @ApiResponse({
    status: 200,
    description: 'Produtos listados com sucesso',
    schema: {
      type: 'object',
      properties: {
        products: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              description: { type: 'string' },
              slug: { type: 'string' },
              price: { type: 'number' },
              currency: { type: 'string' },
              isAvailable: { type: 'boolean' },
              stripePrice: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  unit_amount: { type: 'number' },
                  currency: { type: 'string' },
                  recurring: {
                    type: 'object',
                    properties: {
                      interval: { type: 'string' },
                      interval_count: { type: 'number' },
                    },
                  },
                },
              },
              storageMeteredPrice: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  tiers: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        value: { type: 'number' },
                        up_to: { type: 'number', nullable: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  })
  async list() {
    return this.listPublicProductsUseCase.execute();
  }
}
