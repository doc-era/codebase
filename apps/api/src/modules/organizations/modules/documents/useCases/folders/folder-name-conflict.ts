import { ConflictException } from '@nestjs/common';
import { UniqueConstraintError } from 'sequelize';

/** Unique (organization_id, parent_folder_id, name) among live folders. */
export const FOLDER_NAME_UNIQUE_INDEX =
  'document_folders_org_parent_name_live_unique';

/**
 * Runs a folder write and turns a clash with a live sibling's name into a
 * 409 instead of a raw unique violation (500).
 */
export const withFolderNameConflict = async <T>(
  write: () => Promise<T>,
): Promise<T> => {
  try {
    return await write();
  } catch (error) {
    if (
      error instanceof UniqueConstraintError &&
      (error.parent as { constraint?: string } | undefined)?.constraint ===
        FOLDER_NAME_UNIQUE_INDEX
    ) {
      throw new ConflictException(
        'Já existe uma pasta com este nome neste local',
      );
    }
    throw error;
  }
};
