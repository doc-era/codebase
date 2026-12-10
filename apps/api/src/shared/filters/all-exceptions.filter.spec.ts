import {
  ForbiddenException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { I18nService } from '../i18n/i18n.service';
import { AppException } from '../i18n/app.exception';
import { validationExceptionFactory } from '../i18n/validation-exception.factory';
import { AllExceptionsFilter } from './all-exceptions.filter';

const fixture: Record<string, any> = {
  'pt-BR': {
    errors: { common: { notFound: 'Não encontrado' } },
    validation: { tooShort: '{property} é curto demais' },
  },
  en: {
    errors: { common: { notFound: 'Not found' } },
    validation: { tooShort: '{property} is too short' },
  },
};

function setup(request: Record<string, any>) {
  const auditService = { log: jest.fn().mockResolvedValue(undefined) } as any;
  const auditLookup = {
    memberId: jest.fn().mockResolvedValue('member-1'),
  } as any;
  const filter = new AllExceptionsFilter(
    auditService,
    auditLookup,
    // Models are only used by localeFor*, not by the filter
    new I18nService(
      (locale) => fixture[locale],
      ...([{}, {}, {}, {}] as [any, any, any, any]),
    ),
  );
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
  return { filter, host, auditService, auditLookup, response };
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

describe('AllExceptionsFilter: translated responses', () => {
  const body = (response: any) => response.json.mock.calls[0][0];

  it('translates an AppException by Accept-Language and exposes code', () => {
    const exception = new AppException(
      HttpStatus.NOT_FOUND,
      'errors.common.notFound' as any,
    );
    const en = setup({ headers: { 'accept-language': 'en' } });
    en.filter.catch(exception, en.host);
    expect(en.response.status).toHaveBeenCalledWith(404);
    expect(body(en.response)).toMatchObject({
      statusCode: 404,
      code: 'errors.common.notFound',
      message: 'Not found',
    });

    const pt = setup({});
    pt.filter.catch(exception, pt.host);
    expect(body(pt.response).message).toBe('Não encontrado');
  });

  it('leaves legacy HttpExceptions exactly as before, without code', () => {
    const { filter, host, response } = setup({
      headers: { 'accept-language': 'en' },
    });
    filter.catch(new NotFoundException('Cliente não encontrado'), host);
    const sent = body(response);
    expect(sent.message).toBe('Cliente não encontrado');
    expect(sent).not.toHaveProperty('code');
    expect(sent).not.toHaveProperty('errors');
  });

  it('translates validation errors: first as message, all in errors', () => {
    const { filter, host, response } = setup({
      headers: { 'accept-language': 'en' },
    });
    filter.catch(
      validationExceptionFactory([
        {
          property: 'name',
          value: 'a',
          constraints: { minLength: 'validation.tooShort' },
        },
        {
          property: 'email',
          constraints: { isEmail: 'Texto literal do DTO' },
        },
      ] as any),
      host,
    );
    const sent = body(response);
    expect(sent.statusCode).toBe(400);
    expect(sent.message).toBe('name is too short');
    expect(sent.errors).toEqual(['name is too short', 'Texto literal do DTO']);
    expect(sent).not.toHaveProperty('code');
    expect(sent.message).not.toBe('Bad Request Exception');
  });
});
