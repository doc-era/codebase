import { BadRequestException } from '@nestjs/common';
import { Transaction } from 'sequelize';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';

export type PortalSharedDocumentResponse = {
  id: string;
  customerId: string;
  documentId: string;
  visibleInPortal: boolean;
  portalVersionId: string | null;
  sharedAt: Date | null;
};

export async function assertPortalEnabled(
  settingsModel: typeof CustomerSettings,
  organizationId: string,
  transaction: Transaction,
): Promise<void> {
  const settings = await settingsModel.findByPk(organizationId, {
    transaction,
  });
  if (!settings?.portalEnabled) {
    throw new BadRequestException('O portal do cliente não está ativo');
  }
}

/** The document's highest (non-deleted) version: what the client is pinned to. */
export async function findLatestVersionId(
  versionModel: typeof DocumentVersion,
  documentId: string,
  transaction: Transaction,
): Promise<string> {
  const latest = await versionModel.findOne({
    where: { documentId },
    attributes: ['id'],
    order: [['versionNumber', 'DESC']],
    transaction,
  });
  if (!latest) {
    throw new BadRequestException(
      'O documento não possui versão para compartilhar',
    );
  }
  return latest.id;
}
