import SuggestedDocumentDate, {
  SuggestedDocumentDateAttributes,
} from '../../src/database/models/suggested-document-date.model';
import { SuggestedDateStatus } from '../../src/shared/enums/suggested-date-status.enum';

export const buildSuggestedDocumentDate = ({
  data,
}: {
  data?: Partial<SuggestedDocumentDateAttributes>;
}) => {
  return SuggestedDocumentDate.build({
    id: data?.id,
    documentId: data?.documentId,
    documentVersionId: data?.documentVersionId,
    suggestedDate: data?.suggestedDate || '2024-12-31',
    labelSuggestion: data?.labelSuggestion || 'Important Date',
    contextText: data?.contextText || 'Found in document context',
    confidenceScore: data?.confidenceScore || 0.85,
    status: data?.status || SuggestedDateStatus.PENDING,
    rejectedReason: data?.rejectedReason || null,
    acceptedAt: data?.acceptedAt || null,
    acceptedByUserId: data?.acceptedByUserId || null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
};

export const createSuggestedDocumentDate = async ({
  data,
}: {
  data?: Partial<SuggestedDocumentDateAttributes>;
}): Promise<SuggestedDocumentDate> => {
  return await buildSuggestedDocumentDate({ data }).save();
};
