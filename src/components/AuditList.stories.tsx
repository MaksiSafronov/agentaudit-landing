import { AuditList } from './shared'
import type { AuditRun } from '../features/audits/model'
export default { title: 'AuditList', component: AuditList }

const run: AuditRun = {
  id: 'example', status: 'completed', agent: 'Помощник', scenario: 'privacy',
  endpoint: 'https://example.com/chat', description: 'Учебный агент', simulateError: false,
  startedAt: 1700000000000, finishesAt: 1700000001000,
}
export const Single = { args: { runs: [run] } }
export const Mixed = { args: { runs: [
  run, { ...run, id: 'second', status: 'running' }, { ...run, id: 'third', status: 'failed' },
] } }
