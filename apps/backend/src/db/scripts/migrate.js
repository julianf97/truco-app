import { closeDatabaseConnection, sequelize } from '../index.js';
import { createMigrator } from '../migrator.js';

try {
  await sequelize.authenticate();
  const migrations = await createMigrator().up();

  if (migrations.length === 0) {
    console.log('No pending migrations.');
  } else {
    migrations.forEach(({ name }) => console.log(`Applied: ${name}`));
  }
} catch (error) {
  console.error('Unable to execute migrations:', error.message);
  process.exitCode = 1;
} finally {
  await closeDatabaseConnection().catch(() => undefined);
}
