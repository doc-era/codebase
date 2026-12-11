import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { PortalOrgResolverMiddleware } from './portal-org-resolver.middleware';

describe('PortalOrgResolverMiddleware', () => {
  const build = (execute: jest.Mock) =>
    new PortalOrgResolverMiddleware({ execute } as any);

  it('sets req.portalOrganizationId from X-Portal-Slug', async () => {
    const execute = jest.fn().mockResolvedValue({
      organizationId: 'org-1',
      name: 'Acme',
      defaultLanguage: 'en',
    });
    const req: any = { headers: { 'x-portal-slug': 'acme' } };
    const next = jest.fn();

    await build(execute).use(req, {} as any, next);

    expect(execute).toHaveBeenCalledWith({ slug: 'acme' });
    expect(req.portalOrganizationId).toBe('org-1');
    expect(req.portalOrganizationName).toBe('Acme');
    expect(req.portalOrganizationDefaultLanguage).toBe('en');
    expect(next).toHaveBeenCalledWith();
  });

  it('answers 404 when the header is missing, without resolving', async () => {
    const execute = jest.fn();
    const next = jest.fn();
    await build(execute).use({ headers: {} } as any, {} as any, next);
    expect(execute).not.toHaveBeenCalled();
    expect(next.mock.calls[0][0]).toMatchObject({
      status: 404,
      code: 'errors.portal.auth.portalNotFound',
    });
  });

  it('forwards the resolver error to next()', async () => {
    const error = new AppException(
      HttpStatus.NOT_FOUND,
      'errors.portal.auth.portalNotFound',
    );
    const next = jest.fn();
    await build(jest.fn().mockRejectedValue(error)).use(
      { headers: { 'x-portal-slug': 'x' } } as any,
      {} as any,
      next,
    );
    expect(next).toHaveBeenCalledWith(error);
  });
});
