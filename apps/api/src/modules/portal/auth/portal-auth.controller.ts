import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Patch,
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
  PortalLanguageDto,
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
import { UpdatePortalLanguageUseCase } from './update-portal-language.useCase';
import {
  PortalAttemptLimiter,
  portalDocumentKey,
} from './portal-attempt-limiter';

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
    private readonly updateLanguageUseCase: UpdatePortalLanguageUseCase,
    private readonly attemptLimiter: PortalAttemptLimiter,
  ) {}

  @Get('context')
  context(@Req() req: PortalRequest) {
    return {
      organizationName: req.portalOrganizationName as string,
      defaultLanguage: req.portalOrganizationDefaultLanguage,
      timezone: req.portalOrganizationTimezone as string,
    };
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
    const organizationId = req.portalOrganizationId as string;
    // Failed logins per (organization, CPF/CNPJ), whatever the client address
    const key = portalDocumentKey('login', organizationId, body.document);
    this.attemptLimiter.assertAllowed(key);
    let result: { accessToken: string; customerName: string };
    try {
      result = await this.loginUseCase.execute({
        organizationId,
        document: body.document,
        password: body.password,
      });
    } catch (error) {
      // Only a refused login counts (not a database error)
      if (
        error instanceof HttpException &&
        error.getStatus() === HttpStatus.UNAUTHORIZED
      ) {
        this.attemptLimiter.hit(key);
      }
      throw error;
    }
    setPortalAuthCookies(req, res, result.accessToken);
    return { customerName: result.customerName };
  }

  // No CSRF check: a forged logout only ends the session, while a logout
  // refused for a stale CSRF cookie would leave it alive on a shared computer
  @Post('auth/logout')
  @SkipCsrf()
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(@Res({ passthrough: true }) res: Response): void {
    clearPortalAuthCookies(res);
  }

  @Get('auth/me')
  @UseGuards(PortalAuthGuard)
  me(@GetPortalSession() session: PortalSession) {
    return this.getMeUseCase.execute(session);
  }

  @Patch('auth/me/language')
  @UseGuards(PortalAuthGuard)
  @HttpCode(HttpStatus.OK)
  updateLanguage(
    @GetPortalSession() session: PortalSession,
    @Body() body: PortalLanguageDto,
  ) {
    return this.updateLanguageUseCase.execute({
      session,
      language: body.language,
    });
  }

  @Post('auth/forgot-password')
  @SkipCsrf()
  @Throttle(FORGOT_PASSWORD_THROTTLE)
  @HttpCode(HttpStatus.NO_CONTENT)
  async forgotPassword(
    @Body() body: PortalForgotPasswordDto,
    @Req() req: PortalRequest,
  ): Promise<void> {
    const organizationId = req.portalOrganizationId as string;
    this.attemptLimiter.consume(
      portalDocumentKey('forgot', organizationId, body.document),
    );
    await this.forgotPasswordUseCase.execute({
      organizationId,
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
