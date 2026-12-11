import { ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PortalAuthGuard } from './portal-auth.guard';

const contextFor = (req: object) =>
  ({ switchToHttp: () => ({ getRequest: () => req }) }) as ExecutionContext;

describe('PortalAuthGuard', () => {
  const guard = new PortalAuthGuard();
  const session = {
    accountId: 'acc',
    organizationId: 'org-a',
    customerId: 'cust',
  };

  afterEach(() => jest.restoreAllMocks());

  const authenticated = () =>
    jest
      .spyOn(AuthGuard('portal-jwt').prototype, 'canActivate')
      .mockResolvedValue(true);

  it('rejects when the session org differs from the portal org', async () => {
    authenticated();
    const req = { user: session, portalOrganizationId: 'org-b' };
    await expect(guard.canActivate(contextFor(req))).rejects.toMatchObject({
      status: 401,
      code: 'errors.portal.auth.invalidSession',
    });
  });

  it('allows when the session org matches the portal org', async () => {
    authenticated();
    const req = { user: session, portalOrganizationId: 'org-a' };
    await expect(guard.canActivate(contextFor(req))).resolves.toBe(true);
  });

  it('rejects when no portal organization was resolved (fail closed)', async () => {
    authenticated();
    const req = { user: session };
    await expect(guard.canActivate(contextFor(req))).rejects.toMatchObject({
      status: 401,
      code: 'errors.portal.auth.invalidSession',
    });
  });

  it('does not check the org when authentication fails', async () => {
    jest
      .spyOn(AuthGuard('portal-jwt').prototype, 'canActivate')
      .mockResolvedValue(false);
    const req = { user: session, portalOrganizationId: 'org-b' };
    await expect(guard.canActivate(contextFor(req))).resolves.toBe(false);
  });
});
