import { sequelize, closeDatabaseConnection } from '../index.js';
import { getSelectedSchema, quoteIdentifier } from '../config.js';

const schema = getSelectedSchema();

try {
  await sequelize.authenticate();
  await sequelize.query(
    `CREATE SCHEMA IF NOT EXISTS ${quoteIdentifier(schema)}`,
  );
  console.log(`Schema "${schema}" is ready.`);
} catch (error) {
  console.error('Unable to create the schema:', error.message);
  process.exitCode = 1;
} finally {
  await closeDatabaseConnection().catch(() => undefined);
}
