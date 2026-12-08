import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { GenerateVerificationTokenUseCase } from '../useCases/generate-verification-token.useCase';
import { GenerateMemberVerificationTokenDto } from '../dto/generate-verification-token.dto';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { GetUser } from '../../users/modules/auth/decorators/get-user.decorator';

@ApiTags('Biometric Verification')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('biometric-verification/generate/member')
export class GenerateMemberQRCodeController {
  constructor(
    private readonly generateVerificationTokenUseCase: GenerateVerificationTokenUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Generate biometric verification QR code for the current member',
    description:
      "Generates a biometric verification bound to the authenticated user's membership in the given organization. Only that member can attach it, once.",
  })
  @ApiResponse({ status: 200, description: 'QR code generated successfully' })
  @ApiResponse({ status: 404, description: 'Member not found' })
  async handle(
    @Body() body: GenerateMemberVerificationTokenDto,
    @GetUser('id') userId: string,
  ) {
    return this.generateVerificationTokenUseCase.execute({
      organizationId: body.organizationId,
      userId,
    });
  }
}
