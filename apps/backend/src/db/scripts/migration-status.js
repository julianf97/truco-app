import { closeDatabaseConnection, sequelize } from '../index.js';
import { createMigrator } from '../migrator.js';

try {
  await sequelize.authenticate();
  const migrator = createMigrator();
  const [executed, pending] = await Promise.all([
    migrator.executed(),
    migrator.pending(),
  ]);

  console.log('Executed migrations:');
  executed.forEach(({ name }) => console.log(`- ${name}`));

  console.log('Pending migrations:');
  pending.forEach(({ name }) => console.log(`- ${name}`));
} catch (error) {
  console.error('Unable to obtain migration status:', error.message);
  process.exitCode = 1;
} finally {
  await closeDatabaseConnection().catch(() => undefined);
}
