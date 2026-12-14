import { Injectable } from '@nestjs/common';
import { QueryTypes } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { InjectModel } from '@nestjs/sequelize';
import OrganizationMember from '../../../database/models/organization-member.model';
import SignatureRequest from '../../../database/models/signature-request.model';
import SignatureRequestSigner from '../../../database/models/signature-request-signer.model';
import SignatureAccessCode, {
  AccessCodeType,
} from '../../../database/models/signature-access-code.model';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * One query per kind of item, each returning a `name` column (and, for a
 * version, its `version_number`: the reader words "Version N of <document>").
 */
const NAME_SQL: Record<string, string> = {
  document: 'SELECT name FROM documents WHERE id = :id',
  folder: 'SELECT name FROM document_folders WHERE id = :id',
  document_version: `SELECT d.name AS name, v.version_number AS version_number
    FROM document_versions v JOIN documents d ON d.id = v.document_id WHERE v.id = :id`,
  department: 'SELECT name FROM organization_departments WHERE id = :id',
  document_type: 'SELECT name FROM document_types WHERE id = :id',
  permission_set:
    'SELECT name FROM organization_permission_sets WHERE id = :id',
  role: 'SELECT name FROM organization_roles WHERE id = :id',
  policy: 'SELECT name FROM approval_policies WHERE id = :id',
  invitation:
    'SELECT email AS name FROM organization_invitations WHERE id = :id',
  document_date: 'SELECT label AS name FROM document_dates WHERE id = :id',
  member: `SELECT trim(u.first_name || ' ' || u.last_name) AS name
    FROM organization_members m JOIN users u ON u.id = m.user_id WHERE m.id = :id`,
};

/** An item's name; a version also carries its number (the name is its document's). */
export type ItemName = { name: string; versionNumber?: number };

export type ExternalActor = {
  organizationId: string;
  signatureRequestId: string;
  signerId: string;
  name: string | null;
  email: string | null;
};

/**
 * Small lookups the audit interceptor needs to place an event in the right
 * organization when the request itself does not say (public signing links,
 * routes without :orgId). All are read-only and fail soft (null).
 */
@Injectable()
export class AuditLookupService {
  constructor(
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    @InjectModel(SignatureRequest)
    private readonly requestModel: typeof SignatureRequest,
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    @InjectModel(SignatureAccessCode)
    private readonly accessCodeModel: typeof SignatureAccessCode,
    private readonly sequelize: Sequelize,
  ) {}

  /**
   * Current name of an item, read before a change so the entry stays readable
   * after a deletion or rename. Raw SQL on purpose: it must also find rows
   * that are already soft-deleted.
   */
  async nameOf(
    resource: string,
    id: string,
    itemType?: string,
  ): Promise<ItemName | null> {
    if (!UUID.test(id)) return null;
    const kind =
      resource === 'trash'
        ? itemType === 'version'
          ? 'document_version'
          : itemType
        : resource;
    const sql = NAME_SQL[kind ?? ''];
    if (!sql) return null;
    try {
      const rows = await this.sequelize.query<{
        name: string | null;
        version_number?: number | string | null;
      }>(sql, {
        replacements: { id },
        type: QueryTypes.SELECT,
      });
      const row = rows[0];
      if (!row?.name) return null;
      return row.version_number == null
        ? { name: row.name }
        : { name: row.name, versionNumber: Number(row.version_number) };
    } catch {
      return null;
    }
  }

  async memberId(
    organizationId: string,
    userId: string,
  ): Promise<string | null> {
    try {
      const member = await this.memberModel.findOne({
        where: { organizationId, userId },
        attributes: ['id'],
      });
      return member?.id ?? null;
    } catch {
      return null;
    }
  }

  async organizationOfRequest(
    signatureRequestId: string,
  ): Promise<string | null> {
    try {
      const request = await this.requestModel.findByPk(signatureRequestId, {
        attributes: ['id', 'organizationId'],
      });
      return request?.organizationId ?? null;
    } catch {
      return null;
    }
  }

  private async describeSigner(
    signer: SignatureRequestSigner | null,
  ): Promise<ExternalActor | null> {
    if (!signer) return null;
    const organizationId = await this.organizationOfRequest(
      signer.signatureRequestId,
    );
    if (!organizationId) return null;
    return {
      organizationId,
      signatureRequestId: signer.signatureRequestId,
      signerId: signer.id,
      name: signer.name ?? null,
      email: signer.email ?? null,
    };
  }

  /** Signer behind a public signing / download link (:token). */
  async signerByAccessToken(token: string): Promise<ExternalActor | null> {
    try {
      const signer = await this.signerModel.findOne({
        where: { accessToken: token },
      });
      return this.describeSigner(signer);
    } catch {
      return null;
    }
  }

  async signerById(signerId: string): Promise<ExternalActor | null> {
    try {
      return this.describeSigner(await this.signerModel.findByPk(signerId));
    } catch {
      return null;
    }
  }

  /** Signer behind a download session code (the :token of /public/download/:token/file). */
  async signerByDownloadSession(code: string): Promise<ExternalActor | null> {
    try {
      const session = await this.accessCodeModel.findOne({
        where: { accessCode: code, codeType: AccessCodeType.DOWNLOAD_SESSION },
        attributes: ['signerId'],
      });
      return session ? this.signerById(session.signerId) : null;
    } catch {
      return null;
    }
  }
}
