import { getMessages, MessageKey } from '@doc-era/i18n';
import { HttpException, HttpStatus } from '@nestjs/common';
import { IntlMessageFormat } from 'intl-messageformat';

/** pt-BR text for logs/Sentry (no DI); falls back to the code itself. */
function defaultText(code: string, params?: Record<string, unknown>): string {
  let node: unknown = getMessages('pt-BR');
  for (const part of code.split('.')) {
    if (node === null || typeof node !== 'object') return code;
    node = (node as Record<string, unknown>)[part];
  }
  if (typeof node !== 'string') return code;
  try {
    return String(new IntlMessageFormat(node, 'pt-BR').format(params as any));
  } catch {
    return code;
  }
}

/**
 * Error with a catalog key. `AllExceptionsFilter` translates it into the
 * caller's locale and exposes the key as `code`.
 */
export class AppException extends HttpException {
  constructor(
    status: HttpStatus,
    readonly code: MessageKey,
    readonly params: Record<string, unknown> = {},
  ) {
    super(defaultText(code, params), status);
  }
}
