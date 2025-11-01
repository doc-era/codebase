import {
  Controller,
  Post,
  Body,
  Param,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DeclineSignatureDto } from '../dto/decline-signature.dto';
import { DeclineSignatureUseCase } from '../useCases/decline-signature.useCase';

@ApiTags('Organizations - Document Signer')
@Controller('signature-requests')
export class DeclineSignatureController {
  constructor(
    private readonly declineSignatureUseCase: DeclineSignatureUseCase,
  ) {}

  @Post(':requestId/signers/:signerId/decline')
  @ApiOperation({
    summary: 'Recusar assinatura de documento (não requer autenticação JWT)',
  })
  async handle(
    @Param('requestId') signatureRequestId: string,
    @Param('signerId') signerId: string,
    @Body() body: DeclineSignatureDto,
  ) {
    return this.declineSignatureUseCase.execute({
      signatureRequestId,
      signerId,
      reason: body.reason,
    });
  }
}

