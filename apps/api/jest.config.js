const common = {
  preset: 'ts-jest',
  moduleFileExtensions: ['js', 'json', 'ts'],
  testEnvironment: 'node',
  rootDir: '.',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  globalSetup: '<rootDir>/tests/jest/globalSetup.ts',
  clearMocks: true,
  watchPathIgnorePatterns: ['<rootDir>/node_modules/', '<rootDir>/results/'],
  setupFiles: ['<rootDir>/tests/jest/setupEnv.ts'],
  setupFilesAfterEnv: [
    'jest-extended/all',
    '<rootDir>/tests/jest/setupAfterEnv.ts',
  ],
  globals: {
    'ts-jest': {
      isolatedModules: true,
    },
  },
};

const unit = {
  ...common,
  displayName: 'unit',
  testMatch: ['**/*.spec.[j|t]s'],
};

const integration = {
  ...common,
  displayName: 'integration',
  testMatch: ['**/*.test.[j|t]s'],
};

module.exports = {
  workerIdleMemoryLimit: '3000mb',
  collectCoverage: false,
  collectCoverageFrom: ['src/**/*.{js,ts}'],
  coverageDirectory: '<rootDir>/results/html-reports/coverage',
  coverageReporters: ['text-summary', 'lcov', 'clover'],
  reporters: [
    'default',
    [
      'jest-html-reporters',
      {
        fileName: 'index.html',
        openReport: false,
      },
    ],
  ],
  testTimeout: 15000,
  testEnvironment: 'node',
  projects: [integration, unit],
  globals: {
    'ts-jest': {
      isolatedModules: true,
    },
  },
};
