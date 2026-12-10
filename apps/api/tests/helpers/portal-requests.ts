import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectTaggingCommand,
} from '@aws-sdk/client-s3';
import { createCustomerAccount } from '../factories/customerAccount.factory';
import { createDocumentFolder } from '../factories/documentFolder.factory';
import { createCustomerDocumentRequest } from '../factories/customerDocumentRequest.factory';
import { createOrganizationPermissionSet } from '../factories/organizationPermissionSet.factory';
import { createOrganizationPermission } from '../factories/organizationPermission.factory';
import { appendMemberToPermissionSet } from '../factories/organizationMemberPermissionSet.factory';
import { appendPermissionToPermissionSet } from '../factories/organizationPermissionSetPermissions.factory';
import { setupPortalOrg } from './portal';
import CustomerSettings from '../../src/database/models/customer-settings.model';
import {
  CustomerDocumentRequestAttributes,
  CustomerDocumentRequestStatus,
} from '../../src/database/models/customer-document-request.model';
import OrganizationMember from '../../src/database/models/organization-member.model';
import type { PortalSession } from '../../src/modules/portal/auth/portal-jwt.strategy';

/**
 * Org with the client folders on ("Clientes" / "Cliente Teste" / "Fiscal"),
 * an active portal account (the session) and a pending request targeting
 * "Fiscal", created by a member who holds customers.portal_share.
 */
export async function setupPortalRequest(
  data: Partial<CustomerDocumentRequestAttributes> = {},
) {
  const s = await setupPortalOrg();
  const folder = (name: string, parentFolderId?: string) =>
    createDocumentFolder({
      data: {
        organizationId: s.organization.id,
        createdByUserId: s.user.id,
        name,
        parentFolderId,
      },
    });
  const clients = await folder('Clientes');
  await CustomerSettings.update(
    { clientFoldersParentFolderId: clients.id },
    { where: { organizationId: s.organization.id } },
  );
  const clientFolder = await folder('Cliente Teste', clients.id);
  await s.customer.update({ folderId: clientFolder.id });
  const target = await folder('Fiscal', clientFolder.id);

  const account = await createCustomerAccount({
    organizationId: s.organization.id,
    customerId: s.customer.id,
  });
  const session: PortalSession = {
    accountId: account.id,
    organizationId: s.organization.id,
    customerId: s.customer.id,
  };
  await grantPermission(s.member, 'customers.portal_share');

  const request = await createCustomerDocumentRequest({
    organizationId: s.organization.id,
    customerId: s.customer.id,
    data: {
      title: 'Contrato social',
      targetFolderId: target.id,
      createdByMemberId: s.member.id,
      status: CustomerDocumentRequestStatus.PENDING,
      ...data,
    },
  });
  return { ...s, clients, clientFolder, target, account, session, request };
}

export async function grantPermission(
  member: OrganizationMember,
  permission: string,
) {
  const permissionSet = await createOrganizationPermissionSet({
    organization: { id: member.organizationId } as any,
    data: { name: `Conjunto ${member.id}` } as any,
  });
  await appendPermissionToPermissionSet({
    permissionSet,
    permission: await createOrganizationPermission({
      data: { name: permission },
    }),
  });
  await appendMemberToPermissionSet({ member, permissionSet });
}

/** Byte prefixes of real files. */
export const SAMPLES = {
  pdf: Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(200, 0x20)]),
  png: Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(200, 0x01),
  ]),
  exe: Buffer.concat([
    Buffer.from([0x4d, 0x5a, 0x90, 0x00]),
    Buffer.alloc(200, 0x00),
  ]),
};

/**
 * In-memory S3 for the submit: HeadObject, ranged GetObject and DeleteObject
 * on the objects `put` stores (what the browser's presigned PUT would have
 * left in the bucket).
 */
export function fakeS3() {
  const objects = new Map<
    string,
    { body: Buffer; contentType: string; size?: number; tags: string }
  >();
  const send = jest.fn(async (command: unknown) => {
    if (command instanceof HeadObjectCommand) {
      const o = objects.get(command.input.Key!);
      if (!o) {
        throw Object.assign(new Error('NotFound'), {
          name: 'NotFound',
          $metadata: { httpStatusCode: 404 },
        });
      }
      return {
        ContentLength: o.size ?? o.body.length,
        ContentType: o.contentType,
      };
    }
    if (command instanceof GetObjectCommand) {
      const o = objects.get(command.input.Key!);
      if (!o) {
        throw Object.assign(new Error('NoSuchKey'), {
          name: 'NoSuchKey',
          $metadata: { httpStatusCode: 404 },
        });
      }
      const [, from, to] = /^bytes=(\d+)-(\d+)$/.exec(command.input.Range!)!;
      const slice = o.body.subarray(Number(from), Number(to) + 1);
      return {
        Body: { transformToByteArray: async () => new Uint8Array(slice) },
      };
    }
    if (command instanceof PutObjectTaggingCommand) {
      const o = objects.get(command.input.Key!);
      if (!o) throw new Error('NoSuchKey');
      o.tags = (command.input.Tagging?.TagSet ?? [])
        .map((t) => `${t.Key}=${t.Value}`)
        .join('&');
      return {};
    }
    if (command instanceof DeleteObjectCommand) {
      objects.delete(command.input.Key!);
      return {};
    }
    throw new Error(`Unexpected S3 command ${String(command)}`);
  });
  return {
    send,
    objects,
    /** As the presigned PUT leaves it: tagged pending. */
    put: (key: string, body: Buffer, contentType: string, size?: number) =>
      objects.set(key, {
        body,
        contentType,
        size,
        tags: 'portal-upload=pending',
      }),
    tagsOf: (key: string) => objects.get(key)?.tags,
  };
}

export const uploadKey = (
  organizationId: string,
  requestId: string,
  ext = '.pdf',
  uuid = '3b241101-e2bb-4255-8caf-4136c566a962',
) => `portal-uploads/${organizationId}/${requestId}/${uuid}${ext}`;
