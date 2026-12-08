import { BadRequestException } from '@nestjs/common';
import { Op, literal } from 'sequelize';
import * as crypto from 'crypto';
import { SignatureAccessCode } from '../../../../../database/models/signature-access-code.model';

/** Wrong guesses allowed per emailed code before it is invalidated. */
export const MAX_ACCESS_CODE_ATTEMPTS = 5;

export const TOO_MANY_ATTEMPTS_MESSAGE =
  'Número máximo de tentativas excedido. Solicite um novo código.';

/**
 * Checks `code` against the signer's active emailed code, spending one of its
 * MAX_ACCESS_CODE_ATTEMPTS. On the last wrong guess the code is invalidated
 * (usedAt set), so the signer has to request a new one.
 *
 * The attempt is reserved with a single conditional UPDATE *before* comparing,
 * so parallel guesses cannot get past the limit. These writes run outside any
 * caller transaction on purpose: the caller throws on a wrong code, and a
 * rollback would otherwise undo the counter.
 *
 * Throws BadRequestException when the code is wrong or the attempts are used
 * up. On success the reserved attempt is released (the caller consumes the
 * code).
 */
export async function checkAccessCodeAttempt(
  accessCodeModel: typeof SignatureAccessCode,
  record: SignatureAccessCode,
  code: string,
): Promise<void> {
  const [reserved] = await accessCodeModel.update(
    { failedAttempts: literal('failed_attempts + 1') as unknown as number },
    {
      where: {
        id: record.id,
        usedAt: null,
        failedAttempts: { [Op.lt]: MAX_ACCESS_CODE_ATTEMPTS },
      },
    },
  );

  if (reserved === 0) {
    await invalidate(accessCodeModel, record.id);
    throw new BadRequestException(TOO_MANY_ATTEMPTS_MESSAGE);
  }

  if (codesMatch(record.accessCode, code)) {
    await accessCodeModel.update(
      { failedAttempts: literal('failed_attempts - 1') as unknown as number },
      { where: { id: record.id } },
    );
    return;
  }

  const fresh = await accessCodeModel.findByPk(record.id, {
    attributes: ['failedAttempts'],
  });
  const remaining =
    MAX_ACCESS_CODE_ATTEMPTS -
    (fresh?.failedAttempts ?? MAX_ACCESS_CODE_ATTEMPTS);

  if (remaining <= 0) {
    await invalidate(accessCodeModel, record.id);
    throw new BadRequestException(
      `Código de acesso inválido. ${TOO_MANY_ATTEMPTS_MESSAGE}`,
    );
  }

  throw new BadRequestException(
    `Código de acesso inválido. ${remaining} ${remaining === 1 ? 'tentativa restante' : 'tentativas restantes'}.`,
  );
}

async function invalidate(
  accessCodeModel: typeof SignatureAccessCode,
  id: string,
): Promise<void> {
  await accessCodeModel.update(
    { usedAt: new Date() },
    { where: { id, usedAt: null } },
  );
}

function codesMatch(expected: string, given: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(given ?? '');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
