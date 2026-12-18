import { defineConfig } from '@playwright/test';

const PORT = 8799;
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'off' },
  webServer: { command: `node --disable-warning=ExperimentalWarning scripts/serve.mjs ${PORT}`, url: `http://127.0.0.1:${PORT}/api/health`, reuseExistingServer: !process.env.CI, stdout: 'ignore', stderr: 'pipe' },
});
