import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:15174',
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH,
      args: ['--enable-unsafe-swiftshader'],
    },
  },
  webServer: {
    command:
      'cargo run --locked -- russet:build --drafts && cargo run --locked -- russet:serve --port 15174 --drafts',
    url: 'http://127.0.0.1:15174',
    reuseExistingServer: false,
  },
})
