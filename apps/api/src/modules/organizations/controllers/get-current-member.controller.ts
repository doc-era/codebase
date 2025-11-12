import {
  Controller,
  Get,
  Param,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { GetCurrentMemberUseCase } from '../useCases/get-current-member.useCase';

@ApiTags('Organizations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('organizations/:orgId/members/me')
export class GetCurrentMemberController {
  constructor(
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get current user member in organization',
    description:
      'Returns the organization member record for the currently authenticated user.',
  })
  @ApiParam({
    name: 'orgId',
    description: 'Organization ID',
    type: String,
    format: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: 'Member retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        organizationId: { type: 'string', format: 'uuid' },
        userId: { type: 'string', format: 'uuid' },
        biometricVerificationId: {
          type: 'string',
          format: 'uuid',
          nullable: true,
        },
        isActive: { type: 'boolean' },
        joinedAt: { type: 'string', format: 'date-time' },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Member not found in organization',
  })
  async handle(@Param('orgId') organizationId: string, @Request() req: any) {
    const userId = req.user.id;

    return this.getCurrentMemberUseCase.execute({
      organizationId,
      userId,
    });
  }
}
