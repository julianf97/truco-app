export default {
  clearMocks: true,
  testEnvironment: 'node',
  setupFiles: [
    '<rootDir>/test/jest.setup.js',
    '<rootDir>/test/jest.db-integration.setup.js',
  ],
  testMatch: [
    '<rootDir>/test/integration/match-persistence.test.js',
    '<rootDir>/test/integration/**/*.db.test.js',
  ],
};
