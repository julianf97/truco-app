import { Client } from 'pg';
import { getDatabaseConfig, quoteIdentifier } from '../config.js';

const config = getDatabaseConfig();
const client = new Client({
  host: config.host,
  port: config.port,
  database: process.env.DB_ADMIN_NAME ?? 'postgres',
  user: config.username,
  password: config.password,
});

try {
  await client.connect();

  const result = await client.query(
    'SELECT 1 FROM pg_database WHERE datname = $1',
    [config.database],
  );

  if (result.rowCount === 0) {
    await client.query(`CREATE DATABASE ${quoteIdentifier(config.database)}`);
    console.log(`Database "${config.database}" created.`);
  } else {
    console.log(`Database "${config.database}" already exists.`);
  }
} catch (error) {
  console.error('Unable to create the database:', error.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => undefined);
}
