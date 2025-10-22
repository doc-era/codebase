export enum SuggestedDateStatus {
  PENDING = "pending",
  ACCEPTED = "accepted",
  REJECTED = "rejected",
}

export interface SuggestedDocumentDate {
  id: string;
  documentId: string;
  suggestedDate: string;
  labelSuggestion: string;
  contextText?: string;
  confidenceScore: number;
  status: SuggestedDateStatus;
  rejectedReason?: string;
  acceptedAt?: string;
  acceptedBy?: {
    firstName: string;
    lastName: string;
  };
  createdAt: string;
}

export interface PendingDatesCountResponse {
  count: number;
}
