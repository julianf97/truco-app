if (process.env.RUN_DB_INTEGRATION_TESTS !== 'true')
  throw new Error(
    'Database integration tests require RUN_DB_INTEGRATION_TESTS=true.',
  );

if (process.env.DB_USE_TEST_SCHEMA !== 'true')
  throw new Error(
    'Database integration tests require DB_USE_TEST_SCHEMA=true.',
  );
