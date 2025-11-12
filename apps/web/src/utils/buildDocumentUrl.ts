export const buildDocumentUrl = (orgId: string, documentId: string) => {
  return `/dashboard/${orgId}/documents?itemId=${documentId}&itemType=document`;
};
