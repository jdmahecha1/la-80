import { defineConfig, devices } from '@playwright/test';

// En local se usa el Chrome instalado; en CI, el Chromium que descarga Playwright.
const chrome = { channel: process.env.CI ? undefined : 'chrome', launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } };

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  // El CI dibuja WebGL por software y va lento: la partida avanza más despacio que el reloj.
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: { baseURL: 'http://localhost:5177' },
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'], ...chrome, viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: 'npx vite --port 5177 --strictPort',
    url: 'http://localhost:5177',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
