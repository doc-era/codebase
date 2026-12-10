import { Op, Sequelize, type Transaction } from 'sequelize';
import Customer from '../../../database/models/customer.model';
import CustomerAccount from '../../../database/models/customer-account.model';
import { normalizeTaxId } from '../../../shared/utils/tax-id';

/**
 * Finds the portal account of the customer of `organizationId` whose CPF/CNPJ
 * has the same digits as `document` (punctuation ignored on both sides, so
 * editing the customer's document later is picked up). Scoped by the
 * organization; soft-deleted and inactive customers are skipped. Served by the
 * customers_org_document_digits_idx functional index.
 */
export async function findPortalAccountByDocument(
  organizationId: string,
  document: string,
  options: { transaction?: Transaction; lock?: boolean } = {},
): Promise<{ account: CustomerAccount; customer: Customer } | null> {
  const digits = normalizeTaxId(document);
  if (!digits) return null;
  const { transaction } = options;

  const customers = await Customer.findAll({
    where: {
      organizationId,
      isActive: true,
      [Op.and]: [
        Sequelize.where(
          Sequelize.fn(
            'regexp_replace',
            Sequelize.col('document'),
            '\\D',
            '',
            'g',
          ),
          digits,
        ),
      ],
    },
    transaction,
  });
  if (customers.length === 0) return null;

  const accounts = await CustomerAccount.findAll({
    where: {
      organizationId,
      customerId: { [Op.in]: customers.map((c) => c.id) },
    },
    ...(options.lock && transaction ? { lock: transaction.LOCK.UPDATE } : {}),
    transaction,
  });
  // Prefer an active account when punctuation variants map to several rows
  const account =
    accounts.find((a) => a.status === 'active') ?? accounts[0] ?? null;
  if (!account) return null;
  return {
    account,
    customer: customers.find((c) => c.id === account.customerId)!,
  };
}
