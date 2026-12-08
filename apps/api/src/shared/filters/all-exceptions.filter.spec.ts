import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter';

function setup(request: Record<string, any>) {
  const auditService = { log: jest.fn().mockResolvedValue(undefined) } as any;
  const auditLookup = {
    memberId: jest.fn().mockResolvedValue('member-1'),
  } as any;
  const filter = new AllExceptionsFilter(auditService, auditLookup);
  const response = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const host = {
    getType: () => 'http',
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => ({
        headers: {},
        params: {},
        method: 'GET',
        url: '/x',
        ...request,
      }),
    }),
  } as any;
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  return { filter, host, auditService, auditLookup };
}

const flush = () => new Promise((r) => setImmediate(r));

describe('AllExceptionsFilter: access denied is audited', () => {
  it('records a refused request by a signed-in member', async () => {
    const { filter, host, auditService } = setup({
      user: { id: 'user-1' },
      method: 'DELETE',
      params: { orgId: 'org-1', folderId: 'f-1' },
      route: { path: '/organizations/:orgId/folders/:folderId' },
    });
    filter.catch(new ForbiddenException('Sem permissão'), host);
    await flush();
    expect(auditService.log).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: 'org-1',
        userId: 'user-1',
        memberId: 'member-1',
        action: 'access_denied',
        resourceType: 'folder',
        severity: 'warning',
      }),
    );
  });

  it('ignores other errors and anonymous requests', async () => {
    const a = setup({
      user: { id: 'u' },
      route: { path: '/organizations/:orgId' },
    });
    a.filter.catch(new NotFoundException(), a.host);
    const b = setup({ route: { path: '/organizations/:orgId' } });
    b.filter.catch(new ForbiddenException(), b.host);
    await flush();
    expect(a.auditService.log).not.toHaveBeenCalled();
    expect(b.auditService.log).not.toHaveBeenCalled();
  });

  it('leaves routes that record their own refusals to the interceptor', async () => {
    const { filter, host, auditService } = setup({
      user: { id: 'u' },
      method: 'POST',
      params: { orgId: 'o', requestId: 'r', signerId: 's' },
      route: {
        path: '/organizations/:orgId/signature-requests/:requestId/signers/:signerId/sign',
      },
    });
    filter.catch(new ForbiddenException(), host);
    await flush();
    expect(auditService.log).not.toHaveBeenCalled();
  });
});

describe('AllExceptionsFilter: non-HTTP contexts', () => {
  it('rethrows the original error for RabbitMQ handlers', () => {
    const { filter } = setup({});
    const switchToHttp = jest.fn();
    const host = { getType: () => 'rmq', switchToHttp } as any;
    const error = new Error('handler failed');

    expect(() => filter.catch(error, host)).toThrow(error);
    expect(switchToHttp).not.toHaveBeenCalled();
  });
});
