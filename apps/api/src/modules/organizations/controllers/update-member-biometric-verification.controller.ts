import {
  Controller,
  Patch,
  Param,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { UpdateMemberBiometricVerificationUseCase } from '../useCases/update-member-biometric-verification.useCase';
import { UpdateMemberBiometricVerificationDto } from '../dto/update-member-biometric-verification.dto';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../guards/organization-permissions.guard';
import { CurrentMember } from '../decorators/current-member.decorator';
import OrganizationMember from '../../../database/models/organization-member.model';

@ApiTags('Organizations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
@Controller('organizations/:orgId/members/:memberId/biometric-verification')
export class UpdateMemberBiometricVerificationController {
  constructor(
    private readonly updateMemberBiometricVerificationUseCase: UpdateMemberBiometricVerificationUseCase,
  ) {}

  @Patch()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Update member biometric verification',
    description:
      'Associates a completed biometric verification with an organization member. Only the member itself can update their own verification.',
  })
  @ApiParam({
    name: 'orgId',
    description: 'Organization ID',
    type: String,
    format: 'uuid',
  })
  @ApiParam({
    name: 'memberId',
    description: 'Member ID',
    type: String,
    format: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: 'Member biometric verification updated successfully',
  })
  @ApiResponse({
    status: 400,
    description:
      'Invalid verification ID or verification not completed/not matched',
  })
  @ApiResponse({
    status: 403,
    description: 'Member can only update their own verification',
  })
  @ApiResponse({
    status: 404,
    description: 'Member or verification not found',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('memberId') memberId: string,
    @Body() body: UpdateMemberBiometricVerificationDto,
    @CurrentMember() currentMember: OrganizationMember,
  ) {
    if (currentMember.id !== memberId) {
      throw new ForbiddenException(
        'Você só pode atualizar a sua própria verificação biométrica',
      );
    }

    return this.updateMemberBiometricVerificationUseCase.execute({
      organizationId,
      memberId,
      biometricVerificationId: body.biometricVerificationId,
    });
  }
}
