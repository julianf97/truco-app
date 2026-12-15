import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Umzug, SequelizeStorage } from 'umzug';
import { sequelize } from './index.js';
import { getSelectedSchema } from './config.js';

const currentDirectory = dirname(fileURLToPath(import.meta.url));

export function createMigrator() {
  return new Umzug({
    migrations: {
      glob: ['*.js', { cwd: resolve(currentDirectory, 'migrations') }],
    },
    context: sequelize.getQueryInterface(),
    storage: new SequelizeStorage({
      sequelize,
      schema: getSelectedSchema(),
      tableName: 'sequelize_meta',
    }),
    logger: console,
  });
}
