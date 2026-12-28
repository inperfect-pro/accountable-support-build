import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig, devices } from '@playwright/test'

// A new database for each run, and ports of its own, so the tests never touch
// an app that is already running. Workers load this file too and inherit the path.
process.env.SUPPORT_E2E_DB ??= join(mkdtempSync(join(tmpdir(), 'support-e2e-')), 'support.db')

const address = 'http://localhost:5181'

export default defineConfig({
  testDir: 'e2e',
  // The tests share one database.
  workers: 1,
  use: { baseURL: address, trace: 'off' },
  projects: [{ name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } }],
  webServer: {
    command: 'npm run dev',
    url: address,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      SUPPORT_DB: process.env.SUPPORT_E2E_DB,
      SUPPORT_FRONTEND_PORT: '5181',
      SUPPORT_BACKEND_PORT: '8781',
    },
  },
})
