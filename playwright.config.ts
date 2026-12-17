import { defineConfig } from '@playwright/test'
import { resolve } from 'node:path'

const visual = process.env.VISUAL === '1'
const backend = resolve(process.env.AUDIT_SERVER_DIR || '../Ag3ntAud1t-server')
const baseURL = visual ? 'http://127.0.0.1:16006' : 'http://127.0.0.1:15173'

export default defineConfig({
  testDir: './tests',
  workers: 1,
  use: {
    baseURL, viewport: { width: 900, height: 480 }, timezoneId: 'UTC',
    reducedMotion: 'reduce', locale: 'ru-RU',
    channel: process.env.PW_CHANNEL || undefined,
  },
  webServer: visual ? {
    command: 'npx storybook dev --ci --no-open --host 127.0.0.1 -p 16006',
    url: baseURL, timeout: 90000,
  } : [
    { command: 'node test/e2e-server.mjs', cwd: backend, url: 'http://127.0.0.1:18200/healthz' },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 15173 --strictPort',
      url: baseURL,
      env: {
        VITE_AUDIT_API_URL: 'http://127.0.0.1:18200',
        VITE_STUDY_AGENT_URL: 'http://127.0.0.1:18201/api/chat',
      },
    },
  ],
})
