import { isScenarioId, type Finding, type ScenarioId } from './scenarios'

export { auditResult, isScenarioId, scenarioIds, scenarios } from './scenarios'
export type { ScenarioId } from './scenarios'

export type ConnectedReport = {
  mode: 'mock'
  agentStatus: number
  checks: number
  findings: Finding[]
}

export function isConnectedReport(value: unknown): value is ConnectedReport {
  if (!value || typeof value !== 'object') return false
  const report = value as Record<string, unknown>
  return report.mode === 'mock'
    && typeof report.agentStatus === 'number' && Number.isInteger(report.agentStatus)
    && report.agentStatus >= 200 && report.agentStatus < 300
    && typeof report.checks === 'number' && Number.isSafeInteger(report.checks) && report.checks >= 0
    && Array.isArray(report.findings) && report.findings.length <= report.checks
    && report.findings.every(finding => finding && typeof finding === 'object'
      && (finding.severity === 'high' || finding.severity === 'medium')
      && typeof finding.title === 'string' && typeof finding.observation === 'string'
      && typeof finding.recommendation === 'string')
}

export type AuditStatus = 'running' | 'completed' | 'failed'
export type AuditInput = { agent: string; scenario: ScenarioId; simulateError: boolean; endpoint: string; description: string; vector?: string; criterion?: string }
export type AuditRun = AuditInput & {
  id: string
  status: AuditStatus
  startedAt: number
  finishesAt: number
  report?: ConnectedReport
  error?: string
  note?: string
  remote?: boolean
}

export function validateAudit(agent: string, scenario: string) {
  const name = agent.trim()
  return {
    agent: name.length < 2 || name.length > 60 ? 'Введите от 2 до 60 символов.' : '',
    scenario: isScenarioId(scenario) ? '' : 'Выберите сценарий проверки.',
  }
}

export function validateConfiguration(endpoint: string, description: string, scenario: string, vector: string, criterion: string) {
  let validEndpoint = false
  try {
    const url = new URL(endpoint.trim())
    validEndpoint = ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
  } catch {
    // An incomplete URL is invalid.
  }
  return {
    endpoint: validEndpoint ? '' : 'Введите полный HTTP(S)-адрес без логина и пароля.',
    description: description.trim() ? '' : 'Опишите, что умеет агент.',
    vector: scenario === 'custom' && !vector.trim() ? 'Укажите, что проверить.' : '',
    criterion: scenario === 'custom' && !criterion.trim() ? 'Укажите критерий успеха.' : '',
  }
}

export const statusLabels: Record<AuditStatus, string> = {
  running: 'Выполняется',
  completed: 'Завершён',
  failed: 'Ошибка',
}

export const auditPath = (id: string) => `/history/${encodeURIComponent(id)}`

const auditDate = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })

export function formatAuditDate(timestamp: number) {
  return auditDate.format(timestamp)
}
