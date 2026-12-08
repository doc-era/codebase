import { ModelCtor } from 'sequelize-typescript';
import { databaseModels } from '../../src/database/database-models';

/**
 * Every Sequelize model the app registers, in the same order as
 * `DatabaseModule`.
 *
 * Tests need every model registered on the connection because factories call
 * static model methods (`Model.create`) and associations reference each
 * other. The order matters for sync(): FK options such as ON DELETE CASCADE
 * depend on which side of an association is registered last, so the list is
 * shared with `DatabaseModule` rather than discovered from the filesystem.
 */
export const loadAllModels = (): ModelCtor[] => databaseModels;
