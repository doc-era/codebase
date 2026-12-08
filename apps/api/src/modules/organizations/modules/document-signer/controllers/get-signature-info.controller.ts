import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { GetSignatureInfoByTokenUseCase } from '../useCases/get-signature-info-by-token.useCase';

@ApiTags('Public - Document Signer')
@Controller('public/sign')
export class GetSignatureInfoController {
  constructor(
    private readonly getSignatureInfoByTokenUseCase: GetSignatureInfoByTokenUseCase,
  ) {}

  @Get(':token/info')
  @ApiOperation({
    summary:
      'Obter informações básicas sobre uma solicitação de assinatura (público)',
    description:
      'Endpoint público que retorna informações básicas sobre uma solicitação de assinatura usando o token de acesso. Não retorna URL do documento.',
  })
  async handle(@Param('token') token: string) {
    return this.getSignatureInfoByTokenUseCase.execute({ token });
  }
}
