import { Body, Controller, HttpCode, Param, Patch } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UpdateSignerLanguageDto } from '../dto/update-signer-language.dto';
import { UpdateSignerLanguageByTokenUseCase } from '../useCases/update-signer-language-by-token.useCase';

@ApiTags('Public - Document Signer')
@Controller('public/sign')
export class UpdateSignerLanguageController {
  constructor(
    private readonly updateSignerLanguageByTokenUseCase: UpdateSignerLanguageByTokenUseCase,
  ) {}

  @Patch(':token/language')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Alterar o idioma do assinante (público)',
    description:
      'Endpoint público que define o idioma da página de assinatura e dos e-mails do signatário identificado pelo token de acesso.',
  })
  async handle(
    @Param('token') token: string,
    @Body() body: UpdateSignerLanguageDto,
  ): Promise<void> {
    await this.updateSignerLanguageByTokenUseCase.execute({
      token,
      language: body.language,
    });
  }
}
