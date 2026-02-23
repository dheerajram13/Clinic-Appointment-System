import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    testTimeout: 10000,
    // Run test files sequentially — prevents concurrent SQLite :memory: DB access
    // across worker threads which causes SQLITE_BUSY errors.
    fileParallelism: false,
    // Set env vars here so they are available before any module is imported.
    // Setting them inside test files is too late — config.ts captures them at import time.
    env: {
      NODE_ENV: 'test',
      DB_PATH: ':memory:',
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts'],
      exclude: ['src/server.ts', 'src/openapi/**'],
    },
  },
});
