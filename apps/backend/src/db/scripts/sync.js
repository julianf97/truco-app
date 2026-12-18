import '../../models/index.js';
import { closeDatabaseConnection, sequelize } from '../index.js';

const alter = process.env.DB_SYNC_ALTER === 'true';

try {
  await sequelize.authenticate();
  await sequelize.sync({ alter });
  console.log(`Database synchronized with alter=${alter}.`);
} catch (error) {
  console.error('Unable to synchronize the database:', error.message);
  process.exitCode = 1;
} finally {
  await closeDatabaseConnection().catch(() => undefined);
}
