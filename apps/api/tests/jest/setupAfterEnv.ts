// jest.setup.js
afterEach(() => {
  if (global.gc) {
    // global.gc();
  }

  jest.restoreAllMocks();
});
