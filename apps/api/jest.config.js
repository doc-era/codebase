const path = require('node:path');

/** @type {import('jest').Config} */
module.exports = {
  displayName: 'unit',
  preset: 'ts-jest',
  moduleFileExtensions: ['js', 'json', 'ts'],
  testEnvironment: 'node',
  rootDir: '.',
  testMatch: ['**/*.spec.[jt]s'],
  transform: {
    '^.+\\.(t|j)s$': ['ts-jest', { tsconfig: 'tsconfig.spec.json' }],
  },
  moduleNameMapper: {
    // Its import side effect needs --experimental-vm-modules; see the stub.
    '^pdf-parse/worker$': '<rootDir>/tests/mocks/pdf-parse-worker.ts',
  },
  globalSetup: '<rootDir>/tests/jest/globalSetup.ts',
  clearMocks: true,
  watchPathIgnorePatterns: ['<rootDir>/node_modules/', '<rootDir>/results/'],
  setupFiles: ['<rootDir>/tests/jest/setupEnv.ts'],
  setupFilesAfterEnv: [
    'jest-extended/all',
    '<rootDir>/tests/jest/setupAfterEnv.ts',
  ],
  // Recycle a worker once its heap stays above this after a test file. Specs
  // that still compile the full AppModule grow a worker's heap by ~150-250MB
  // per file, so this keeps each worker bounded well below max-old-space-size.
  workerIdleMemoryLimit: '1024MB',
  collectCoverage: false,
  collectCoverageFrom: ['src/**/*.{js,ts}'],
  coverageDirectory: '<rootDir>/results/html-reports/coverage',
  coverageReporters: ['text-summary', 'lcov', 'clover'],
  reporters: [
    'default',
    [
      'jest-html-reporters',
      {
        publicPath: path.join(__dirname, 'results/html-reports'),
        filename: 'index.html',
        openReport: false,
      },
    ],
  ],
  testTimeout: 15000,
};
