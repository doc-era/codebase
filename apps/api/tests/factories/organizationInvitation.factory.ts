import { randomUUID } from 'node:crypto';
import OrganizationInvitation, {
  OrganizationInvitationAttributes,
  InvitationStatus,
} from '../../src/database/models/organization-invitation.model';
import Organization from '../../src/database/models/organization.model';
import { createOrganization } from './organization.factory';

export const buildOrganizationInvitation = ({
  data,
}: {
  data?: Partial<OrganizationInvitationAttributes>;
} = {}) => {
  return OrganizationInvitation.build({
    email: `${randomUUID()}@test.com`,
    invitedBy: randomUUID(),
    permissionSetId: randomUUID(),
    token: randomUUID(),
    status: InvitationStatus.PENDING,
    acceptedAt: null,
    cancelledAt: null,
    cancelledBy: null,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    ...data,
  });
};

export const createOrganizationInvitation = async ({
  data,
  organization,
}: {
  data?: Partial<OrganizationInvitationAttributes>;
  organization?: Organization;
} = {}): Promise<OrganizationInvitation> => {
  let organizationId = organization?.id;

  if (!organizationId) {
    organizationId = (await createOrganization()).id;
  }

  return await buildOrganizationInvitation({
    data: { ...data, organizationId },
  }).save();
};
