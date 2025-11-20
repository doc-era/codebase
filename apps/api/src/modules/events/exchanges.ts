import { RabbitMQExchangeConfig } from '@golevelup/nestjs-rabbitmq';

export const DOCUMENT_EXCHANGE = 'docera.documents';
export const FOLDER_EXCHANGE = 'docera.folders';
export const USER_EXCHANGE = 'docera.users';
export const ORGANIZATION_EXCHANGE = 'docera.organizations';
export const APPROVAL_EXCHANGE = 'docera.approvals';
export const SIGNATURE_EXCHANGE = 'docera.signatures';
export const CRON_EXCHANGE = 'docera.cron';
export const CUSTOMER_EXCHANGE = 'docera.customers';

export const DOCERA_EXCHANGES: RabbitMQExchangeConfig[] = [
  {
    name: DOCUMENT_EXCHANGE,
    type: 'topic',
  },
  {
    name: FOLDER_EXCHANGE,
    type: 'topic',
  },
  {
    name: USER_EXCHANGE,
    type: 'topic',
  },
  {
    name: ORGANIZATION_EXCHANGE,
    type: 'topic',
  },
  {
    name: APPROVAL_EXCHANGE,
    type: 'topic',
  },
  {
    name: SIGNATURE_EXCHANGE,
    type: 'topic',
  },
  {
    name: CRON_EXCHANGE,
    type: 'topic',
  },
  {
    name: CUSTOMER_EXCHANGE,
    type: 'topic',
  },
];
