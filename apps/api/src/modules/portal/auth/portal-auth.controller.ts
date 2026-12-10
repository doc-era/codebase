import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import {
  clearPortalAuthCookies,
  setPortalAuthCookies,
} from '../../../shared/auth/auth-cookies';
import { PortalRoute, SkipCsrf } from '../../../shared/csrf/csrf.guard';
import {
  FORGOT_PASSWORD_THROTTLE,
  LOGIN_THROTTLE,
} from '../../../shared/throttle/throttle-limits';
import {
  PortalForgotPasswordDto,
  PortalLoginDto,
  PortalSetPasswordDto,
} from './dtos/portal-auth.dto';
import { PortalAuthGuard } from './portal-auth.guard';
import { GetPortalSession } from './get-portal-session.decorator';
import type { PortalSession } from './portal-jwt.strategy';
import type { PortalRequest } from './portal-org-resolver.middleware';
import { PortalLoginUseCase } from './portal-login.useCase';
import { ActivatePortalAccountUseCase } from './activate-portal-account.useCase';
import { PortalForgotPasswordUseCase } from './portal-forgot-password.useCase';
import { PortalResetPasswordUseCase } from './portal-reset-password.useCase';
import { GetPortalMeUseCase } from './get-portal-me.useCase';

/**
 * Client portal endpoints. The organization always comes from the address
 * (PortalOrgResolverMiddleware sets req.portalOrganizationId), never from the
 * body.
 */
@ApiTags('Portal')
@PortalRoute()
@Controller('portal')
export class PortalAuthController {
  constructor(
    private readonly loginUseCase: PortalLoginUseCase,
    private readonly activateUseCase: ActivatePortalAccountUseCase,
    private readonly forgotPasswordUseCase: PortalForgotPasswordUseCase,
    private readonly resetPasswordUseCase: PortalResetPasswordUseCase,
    private readonly getMeUseCase: GetPortalMeUseCase,
  ) {}

  @Get('context')
  context(@Req() req: PortalRequest) {
    return { organizationName: req.portalOrganizationName as string };
  }

  @Post('auth/activate')
  @SkipCsrf()
  @Throttle(LOGIN_THROTTLE)
  @HttpCode(HttpStatus.OK)
  async activate(
    @Body() body: PortalSetPasswordDto,
    @Req() req: PortalRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, customerName } = await this.activateUseCase.execute({
      organizationId: req.portalOrganizationId as string,
      token: body.token,
      password: body.password,
    });
    setPortalAuthCookies(req, res, accessToken);
    return { customerName };
  }

  @Post('auth/login')
  @SkipCsrf()
  @Throttle(LOGIN_THROTTLE)
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: PortalLoginDto,
    @Req() req: PortalRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, customerName } = await this.loginUseCase.execute({
      organizationId: req.portalOrganizationId as string,
      document: body.document,
      password: body.password,
    });
    setPortalAuthCookies(req, res, accessToken);
    return { customerName };
  }

  // Cookie-authenticated write: the CSRF check stays on
  @Post('auth/logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(@Res({ passthrough: true }) res: Response): void {
    clearPortalAuthCookies(res);
  }

  @Get('auth/me')
  @UseGuards(PortalAuthGuard)
  me(@GetPortalSession() session: PortalSession) {
    return this.getMeUseCase.execute(session);
  }

  @Post('auth/forgot-password')
  @SkipCsrf()
  @Throttle(FORGOT_PASSWORD_THROTTLE)
  @HttpCode(HttpStatus.NO_CONTENT)
  async forgotPassword(
    @Body() body: PortalForgotPasswordDto,
    @Req() req: PortalRequest,
  ): Promise<void> {
    await this.forgotPasswordUseCase.execute({
      organizationId: req.portalOrganizationId as string,
      document: body.document,
    });
  }

  @Post('auth/reset-password')
  @SkipCsrf()
  @Throttle(LOGIN_THROTTLE)
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetPassword(
    @Body() body: PortalSetPasswordDto,
    @Req() req: PortalRequest,
  ): Promise<void> {
    await this.resetPasswordUseCase.execute({
      organizationId: req.portalOrganizationId as string,
      token: body.token,
      password: body.password,
    });
  }
}
