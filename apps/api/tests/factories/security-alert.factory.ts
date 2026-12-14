import SecurityAlert, {
  SecurityAlertAttributes,
} from '../../src/database/models/security-alert.model';

export const buildSecurityAlert = ({
  data,
}: {
  data: Partial<SecurityAlertAttributes> & { organizationId: string };
}) => {
  return SecurityAlert.build({
    id: data.id,
    organizationId: data.organizationId,
    userId: data.userId ?? null,
    memberId: data.memberId ?? null,
    alertType: data.alertType || 'unusual_access',
    description: data.description || 'Security alert detected',
    descriptionKey: data.descriptionKey ?? null,
    descriptionParams: data.descriptionParams ?? null,
    severity: data.severity || 'medium',
    metadata: data.metadata || {},
    resolvedAt: data.resolvedAt ?? null,
    resolvedByMemberId: data.resolvedByMemberId ?? null,
    resolutionNotes: data.resolutionNotes ?? null,
    createdAt: data.createdAt || new Date(),
    updatedAt: data.updatedAt || new Date(),
  });
};

export const createSecurityAlert = async ({
  data,
}: {
  data: Partial<SecurityAlertAttributes> & { organizationId: string };
}): Promise<SecurityAlert> => {
  return await buildSecurityAlert({ data }).save();
};
