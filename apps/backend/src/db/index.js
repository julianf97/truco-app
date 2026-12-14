import { Sequelize } from 'sequelize';
import { getDatabaseConfig } from './config.js';

const config = getDatabaseConfig();

export const sequelize = new Sequelize(
  config.database,
  config.username,
  config.password,
  {
    dialect: 'postgres',
    host: config.host,
    port: config.port,
    logging: config.logging,
    pool: config.pool,
    define: {
      schema: config.schema,
      underscored: true,
    },
  },
);

export async function closeDatabaseConnection() {
  await sequelize.close();
}
