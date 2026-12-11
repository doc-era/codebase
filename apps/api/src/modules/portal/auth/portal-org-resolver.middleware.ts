import type { Locale } from '@doc-era/i18n';
import { Injectable, NestMiddleware, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import type { NextFunction, Request, Response } from 'express';
import {
  PORTAL_NOT_FOUND_CODE,
  ResolvePortalOrganizationUseCase,
} from './resolve-portal-organization.useCase';

export const PORTAL_SLUG_HEADER = 'x-portal-slug';

export type PortalRequest = Request & {
  portalOrganizationId?: string;
  portalOrganizationName?: string;
  portalOrganizationDefaultLanguage?: Locale;
  portalOrganizationTimezone?: string;
};

/**
 * Resolves the organization of a /portal/* request from the X-Portal-Slug
 * header (set by the portal app from its hostname) and stores it on the
 * request. The organization of a portal request never comes from the body or
 * the path.
 */
@Injectable()
export class PortalOrgResolverMiddleware implements NestMiddleware {
  constructor(
    private readonly resolvePortalOrganizationUseCase: ResolvePortalOrganizationUseCase,
  ) {}

  async use(req: PortalRequest, _res: Response, next: NextFunction) {
    const header = req.headers[PORTAL_SLUG_HEADER];
    const slug = Array.isArray(header) ? header[0] : header;
    if (!slug) {
      return next(
        new AppException(HttpStatus.NOT_FOUND, PORTAL_NOT_FOUND_CODE),
      );
    }
    try {
      const { organizationId, name, defaultLanguage, timezone } =
        await this.resolvePortalOrganizationUseCase.execute({ slug });
      req.portalOrganizationId = organizationId;
      req.portalOrganizationName = name;
      req.portalOrganizationDefaultLanguage = defaultLanguage;
      req.portalOrganizationTimezone = timezone;
      next();
    } catch (error) {
      next(error);
    }
  }
}
