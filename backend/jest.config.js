module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/dist'],
  testMatch: ['**/__tests__/**/*.test.js'],
  collectCoverageFrom: [
    'dist/**/*.js',
    '!dist/**/__tests__/**',
    '!dist/index.js',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  setupFilesAfterEnv: ['<rootDir>/dist/__tests__/setup.js'],
  testTimeout: 10000,
};
