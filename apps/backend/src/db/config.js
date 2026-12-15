import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const currentDirectory = dirname(fileURLToPath(import.meta.url));
const environmentPath = resolve(currentDirectory, '../../.env');

dotenv.config({
  path: environmentPath,
  quiet: process.env.NODE_ENV === 'test',
});

const IDENTIFIER_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

function readIdentifier(name, fallback) {
  const value = process.env[name] ?? fallback;

  if (!IDENTIFIER_PATTERN.test(value)) {
    throw new Error(`${name} must be a valid PostgreSQL identifier.`);
  }

  return value;
}

function readPort() {
  const value = Number(process.env.DB_PORT ?? 5432);

  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error('DB_PORT must be an integer between 1 and 65535.');
  }

  return value;
}

export function getSelectedSchema() {
  return process.env.DB_USE_TEST_SCHEMA === 'true'
    ? readIdentifier('DB_TEST_SCHEMA', 'testing')
    : readIdentifier('DB_SCHEMA', 'public');
}

export function getDatabaseConfig() {
  return {
    host: process.env.DB_HOST ?? 'localhost',
    port: readPort(),
    database: readIdentifier('DB_NAME', 'truco_db'),
    username: process.env.DB_USER ?? 'postgres',
    password: String(process.env.DB_PASSWORD ?? ''),
    schema: getSelectedSchema(),
    logging: process.env.DB_LOGGING === 'true' ? console.log : false,
    pool: {
      max: Number(process.env.DB_POOL_MAX ?? 5),
      min: Number(process.env.DB_POOL_MIN ?? 0),
      acquire: Number(process.env.DB_POOL_ACQUIRE_MS ?? 30000),
      idle: Number(process.env.DB_POOL_IDLE_MS ?? 10000),
    },
  };
}

export function quoteIdentifier(identifier) {
  if (!IDENTIFIER_PATTERN.test(identifier)) {
    throw new Error('Invalid PostgreSQL identifier.');
  }

  return `"${identifier}"`;
}
