/**
 * Who a new folder is attributed to: a member's user, or a client's portal
 * account (folders a portal upload had to create). Exactly one is set on the
 * row (document_folders_creator_one_chk).
 */
export type FolderCreator = { userId: string } | { customerAccountId: string };

/** The creator columns of a `document_folders` row. */
export function folderCreatorColumns(creator: FolderCreator): {
  createdByUserId: string | null;
  createdByCustomerAccountId: string | null;
} {
  const userId = 'userId' in creator ? creator.userId : undefined;
  const accountId =
    'customerAccountId' in creator ? creator.customerAccountId : undefined;
  if (!userId === !accountId) {
    throw new Error('A folder needs exactly one creator');
  }
  return {
    createdByUserId: userId ?? null,
    createdByCustomerAccountId: accountId ?? null,
  };
}
