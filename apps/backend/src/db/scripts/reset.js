import '../../models/index.js';
import { closeDatabaseConnection, sequelize } from '../index.js';
import { getSelectedSchema, quoteIdentifier } from '../config.js';

const schema = getSelectedSchema();

try {
  await sequelize.authenticate();
  await sequelize.sync({ force: true });
  await sequelize.query(
    `DROP TABLE IF EXISTS ${quoteIdentifier(schema)}."sequelize_meta"`,
  );
  console.log(`Database schema "${schema}" was reset from Sequelize models.`);
} catch (error) {
  console.error('Unable to reset the database:', error.message);
  process.exitCode = 1;
} finally {
  await closeDatabaseConnection().catch(() => undefined);
}
