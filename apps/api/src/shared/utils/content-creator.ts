import { IncludeOptions } from 'sequelize';
import User from '../../database/models/user.model';
import Customer from '../../database/models/customer.model';
import CustomerAccount from '../../database/models/customer-account.model';

/**
 * Who created a document, folder or version, as the member screens show it.
 *
 * Rows are created either by a member (a user) or, through the client portal,
 * by a customer account (`*_customer_account_id`, exactly one of the two is
 * set). Every API response that shows a creator uses this union, told apart
 * by `type`. The user variant keeps the fields the endpoint always returned
 * (`email` only where it was returned before).
 */
export type UserCreatorDto = {
  type: 'user';
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
};

export type CustomerCreatorDto = {
  type: 'customer';
  /** The customer account (portal login) id. */
  id: string;
  customerId: string;
  /** "<customer name> (portal)" */
  name: string;
};

export type ContentCreatorDto = UserCreatorDto | CustomerCreatorDto;

/** Display name of a portal account: "<customer name> (portal)". */
export const portalCreatorName = (customerName: string | null | undefined) =>
  `${customerName || 'Cliente'} (portal)`;

/**
 * Include for a portal-account creator association (e.g.
 * `createdByCustomerAccount`, `uploadedByCustomerAccount`) with the customer
 * name `toContentCreator` needs.
 */
export const customerAccountCreatorInclude = (as: string): IncludeOptions => ({
  model: CustomerAccount,
  as,
  attributes: ['id', 'customerId'],
  required: false,
  include: [
    {
      model: Customer.scope('withDeleted'),
      as: 'customer',
      attributes: ['id', 'name'],
      required: false,
    },
  ],
});

/**
 * Builds the creator from the loaded associations. Null only when neither is
 * loaded (the user or account row is gone), so callers never crash on it.
 */
export const toContentCreator = (
  user: User | null | undefined,
  account: CustomerAccount | null | undefined,
  { withEmail = false }: { withEmail?: boolean } = {},
): ContentCreatorDto | null => {
  if (user) {
    return {
      type: 'user',
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      ...(withEmail ? { email: user.email } : {}),
    };
  }
  if (account) {
    return {
      type: 'customer',
      id: account.id,
      customerId: account.customerId,
      name: portalCreatorName(account.customer?.name),
    };
  }
  return null;
};

/** Single display string ("Maria Silva" / "Padaria (portal)"). */
export const contentCreatorName = (creator: ContentCreatorDto | null) => {
  if (!creator) return '';
  if (creator.type === 'customer') return creator.name;
  return [creator.firstName, creator.lastName].filter(Boolean).join(' ');
};
