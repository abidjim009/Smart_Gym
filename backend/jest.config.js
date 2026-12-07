// Jest runs only the *.jest.js files so it never collides with the existing Vitest tests (*.test.js).
export default {
  testEnvironment: 'node',
  transform: {},                       // no Babel: use native ESM (package.json has "type": "module")
  testMatch: ['<rootDir>/test/jest/**/*.jest.js'],
  clearMocks: true,
  resetMocks: true
};
