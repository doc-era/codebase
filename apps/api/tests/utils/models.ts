import { ModelCtor } from 'sequelize-typescript';
import { databaseModels } from '../../src/database/database-models';

/**
 * Every Sequelize model the app registers, in the same order as
 * `DatabaseModule`.
 *
 * Tests need every model registered on the connection because factories call
 * static model methods (`Model.create`) and associations reference each
 * other. The list is shared with `DatabaseModule` rather than discovered from
 * the filesystem. The schema itself comes from the migrations (see
 * migrateTestDatabase.ts); models are never synced.
 */
export const loadAllModels = (): ModelCtor[] => databaseModels;
