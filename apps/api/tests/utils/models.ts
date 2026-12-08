import fs from 'node:fs';
import path from 'node:path';
import { Model, ModelCtor } from 'sequelize-typescript';

const MODELS_DIR = path.resolve(__dirname, '../../src/database/models');

let cachedModels: ModelCtor[] | undefined;

/**
 * Loads every Sequelize model declared under `src/database/models`.
 *
 * Tests need every model registered on the connection because factories call
 * static model methods (`Model.create`) and associations reference each
 * other. Loading the files directly keeps tests from importing
 * `DatabaseModule`/`AppModule` just to get the model list, and new models are
 * picked up automatically.
 */
export const loadAllModels = (): ModelCtor[] => {
  if (cachedModels) return cachedModels;

  const models = new Set<ModelCtor>();

  for (const file of fs.readdirSync(MODELS_DIR).sort()) {
    if (!/\.model\.(t|j)s$/.test(file)) continue;

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const exported = require(path.join(MODELS_DIR, file));

    for (const value of Object.values(exported)) {
      if (typeof value === 'function' && value.prototype instanceof Model) {
        models.add(value as ModelCtor);
      }
    }
  }

  cachedModels = [...models];
  return cachedModels;
};
