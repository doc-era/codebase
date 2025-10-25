import DocumentDateNotification, {
  DocumentDateNotificationAttributes,
} from '../../src/database/models/document-date-notification.model';

export const buildDocumentDateNotification = ({
  data,
}: {
  data?: Partial<DocumentDateNotificationAttributes>;
}) => {
  return DocumentDateNotification.build({
    id: data?.id,
    documentDateId: data?.documentDateId,
    notificationValue: data?.notificationValue || 7,
    notificationUnit: data?.notificationUnit || 'days',
    createdByUserId: data?.createdByUserId,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
};

export const createDocumentDateNotification = async ({
  data,
}: {
  data?: Partial<DocumentDateNotificationAttributes>;
}): Promise<DocumentDateNotification> => {
  return await buildDocumentDateNotification({ data }).save();
};
