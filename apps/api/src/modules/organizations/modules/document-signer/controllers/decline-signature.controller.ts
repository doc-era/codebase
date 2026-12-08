import { Controller, Post, Body, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DeclineSignatureDto } from '../dto/decline-signature.dto';
import { DeclineSignatureByTokenUseCase } from '../useCases/decline-signature-by-token.useCase';

@ApiTags('Public - Document Signer')
@Controller('public/sign')
export class DeclineSignatureController {
  constructor(
    private readonly declineSignatureByTokenUseCase: DeclineSignatureByTokenUseCase,
  ) {}

  @Post(':token/decline')
  @ApiOperation({
    summary: 'Recusar assinatura de documento (público)',
    description:
      'Endpoint público que recusa a assinatura do signatário identificado pelo token de acesso.',
  })
  async handle(
    @Param('token') token: string,
    @Body() body: DeclineSignatureDto,
  ) {
    return this.declineSignatureByTokenUseCase.execute({
      token,
      reason: body.reason,
    });
  }
}
