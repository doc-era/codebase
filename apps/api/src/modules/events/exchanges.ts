import { RabbitMQExchangeConfig } from '@golevelup/nestjs-rabbitmq';

export const DOCUMENT_EXCHANGE = 'docera.documents';
export const FOLDER_EXCHANGE = 'docera.folders';
export const USER_EXCHANGE = 'docera.users';
export const ORGANIZATION_EXCHANGE = 'docera.organizations';
export const APPROVAL_EXCHANGE = 'docera.approvals';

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
];
