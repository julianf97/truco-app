import dotenv from 'dotenv';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDirectory = dirname(fileURLToPath(import.meta.url));
const backendDirectory = resolve(currentDirectory, '..');
const environmentPath = resolve(backendDirectory, '.env');
const identifierPattern = /^[A-Za-z_][A-Za-z0-9_]*$/;

dotenv.config({ path: environmentPath, quiet: true });

const productionSchema = process.env.DB_SCHEMA ?? 'public';
const testSchema = process.env.DB_TEST_SCHEMA ?? 'testing';

function assertSafeTestSchema() {
  if (!identifierPattern.test(testSchema))
    throw new Error('DB_TEST_SCHEMA must be a valid PostgreSQL identifier.');

  if (!identifierPattern.test(productionSchema))
    throw new Error('DB_SCHEMA must be a valid PostgreSQL identifier.');

  if (testSchema === productionSchema)
    throw new Error(
      'DB_TEST_SCHEMA must differ from DB_SCHEMA to protect production data.',
    );

  if (
    testSchema === 'public' ||
    testSchema === 'information_schema' ||
    testSchema.startsWith('pg_')
  )
    throw new Error('DB_TEST_SCHEMA must be an isolated, non-system schema.');
}

try {
  assertSafeTestSchema();
} catch (error) {
  console.error(
    `Database integration tests were not started: ${error.message}`,
  );
  process.exitCode = 1;
}

if (process.exitCode !== 1) {
  const jestPath = resolve(
    backendDirectory,
    '../../node_modules/jest/bin/jest.js',
  );
  // Never reuse the configured schema: each invocation owns a bounded unique namespace.
  const runSchema = `${testSchema.slice(0, 24)}_run_${process.pid}_${Date.now()}`;
  if (
    !identifierPattern.test(runSchema) ||
    runSchema.length > 63 ||
    runSchema === productionSchema
  ) {
    throw new Error('The generated test schema is invalid.');
  }
  console.log(
    `Running database integration tests in isolated schema ${runSchema}.`,
  );
  const result = spawnSync(
    process.execPath,
    [
      '--experimental-vm-modules',
      jestPath,
      '--config',
      'jest.db-integration.config.js',
      '--runInBand',
      ...process.argv.slice(2),
    ],
    {
      cwd: backendDirectory,
      env: {
        ...process.env,
        NODE_ENV: 'test',
        RUN_DB_INTEGRATION_TESTS: 'true',
        DB_USE_TEST_SCHEMA: 'true',
        DB_TEST_SCHEMA: runSchema,
      },
      stdio: 'inherit',
    },
  );

  if (result.error) {
    console.error(
      `Database integration test runner failed to start: ${result.error.message}`,
    );
    process.exitCode = 1;
  } else process.exitCode = result.status ?? 1;
}
