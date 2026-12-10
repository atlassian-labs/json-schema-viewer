const config = {
  testEnvironment: 'jsdom',
  transform: {
    '\\.[jt]sx?$': 'babel-jest',
  },
  moduleNameMapper: {
    '^monaco-editor/editor/editor.api$': '<rootDir>/src/test/monaco-runtime-mock.js',
    '^monaco-editor/language/json/monaco.contribution$': '<rootDir>/src/test/monaco-runtime-mock.js',
    '\\.(css|less|scss|sass)$': '<rootDir>/src/test/style-mock.js',
  },
  testPathIgnorePatterns: ['<rootDir>/e2e/'],
  setupFiles: ['<rootDir>/src/test/setup.js'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/schema.ts',
    '!src/stories/**',
    '!src/test/**',
  ],
  coverageThreshold: {
    global: {
      branches: 90,
      functions: 90,
      lines: 90,
      statements: 90,
    },
  },
  // https://stackoverflow.com/questions/49263429/jest-gives-an-error-syntaxerror-unexpected-token-export
  transformIgnorePatterns: ['node_modules/jest-runner'],
};
module.exports = config;
