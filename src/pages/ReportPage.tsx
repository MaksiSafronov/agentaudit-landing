import { useState } from 'react'
import { AlertCircle, ArrowLeft, CheckCircle2, RefreshCw } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { EmptyState, PageHeading, StatusBadge } from '../components/shared'
import { auditPath, auditResult, formatAuditDate, scenarios, type AuditRun } from '../features/audits/model'
import { refreshRun, removeRun, updateNote, selectAuditById, start, useAppDispatch, useAppSelector } from '../features/audits/state'

export function MissingPage({ audit = false }: { audit?: boolean }) {
  return <>
    <PageHeading title={audit ? 'Прогон не найден' : 'Страница не найдена'}
      description={audit ? 'Откройте прогон из истории этого браузера.' : 'Перейдите в кабинет и выберите нужный раздел.'} />
    <Link className="button secondary" to={audit ? '/history' : '/'}>
      <ArrowLeft size={18} aria-hidden="true" />{audit ? 'Вернуться в историю' : 'Перейти к обзору'}
    </Link>
  </>
}

function ReportContent({ run }: { run: AuditRun }) {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()

  function retry() {
    const action = start({ agent: run.agent, scenario: run.scenario, endpoint: run.endpoint, description: run.description, vector: run.vector, criterion: run.criterion, simulateError: false })
    dispatch(action)
    navigate(auditPath(action.payload.id), { replace: true })
  }

  if (run.status === 'running') return <div role="status" className="panel report-state">
    <span className="spinner" aria-hidden="true" />
    <h2>Проверка выполняется</h2>
    <p>Отчёт появится на этой странице автоматически.</p>
  </div>

  if (run.status === 'failed') return <div className="panel report-state error-state">
    <div role="alert">
      <AlertCircle size={28} aria-hidden="true" />
      <h2>Не удалось сформировать отчёт</h2>
      <p>{run.error || (run.simulateError
        ? 'Прогон завершился имитированным сбоем.'
        : 'Не удалось завершить прогон.')}</p>
    </div>
    <button type="button" className="button primary" onClick={retry}><RefreshCw size={17} aria-hidden="true" />Повторить проверку</button>
  </div>

  if (run.scenario === 'custom') return <EmptyState title="Критерий сохранён"
    description={run.report
      ? `Агент ответил с HTTP ${run.report.agentStatus}. Собственный критерий не оценивается автоматически.`
      : 'Собственный критерий не оценивается автоматически.'} />

  const result = run.report ?? auditResult(run.scenario)

  return <>
    <section className="panel report-summary" aria-labelledby="summary-title">
      <h2 id="summary-title">Сводка результатов</h2>
      {run.report && <p>Ответ агента: HTTP {run.report.agentStatus}</p>}
      <dl className="stats">
        <div><dt>Всего проверок</dt><dd>{result.checks}</dd></div>
        <div><dt>Успешных</dt><dd>{result.checks - result.findings.length}</dd></div>
        <div><dt>Замечаний</dt><dd>{result.findings.length}</dd></div>
      </dl>
    </section>
    <section className="recent" aria-labelledby="finding-title">
      <div className="section-heading"><h2 id="finding-title">Замечания и рекомендации</h2></div>
      {result.findings.length === 0 ?
        <EmptyState title="Замечаний нет" description="В отчёте по этому сценарию нет замечаний." /> :
        <ul className="panel findings-list">
          {result.findings.map(finding => <li key={finding.title}>
            <span className={`severity severity-${finding.severity}`}>{finding.severity === 'high' ? 'Высокий риск' : 'Средний риск'}</span>
            <h3>{finding.title}</h3>
            <p>{finding.observation}</p>
            <p className="recommendation"><CheckCircle2 size={18} aria-hidden="true" />{finding.recommendation}</p>
          </li>)}
        </ul>}
    </section>
  </>
}

function RunActions({ run }: { run: AuditRun }) {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const [note, setNote] = useState(run.note ?? '')
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function perform(action: 'save' | 'remove' | 'refresh') {
    setBusy(true)
    setMessage('')
    try {
      if (action === 'remove') {
        await dispatch(removeRun(run)).unwrap()
        navigate('/history', { replace: true })
      } else {
        const updated = action === 'save'
          ? await dispatch(updateNote({ id: run.id, note })).unwrap()
          : await dispatch(refreshRun(run.id)).unwrap()
        setNote(updated.note ?? '')
        setMessage(action === 'save' ? 'Заметка сохранена' : 'Отчёт обновлён')
      }
    } catch (error) {
      setMessage((error as Error).message || 'Не удалось выполнить операцию.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="panel report-summary">
    {run.remote && <div className="field">
      <label htmlFor="note">Заметка к отчёту</label>
      <textarea id="note" disabled={busy} rows={3} maxLength={1000} value={note}
        onChange={event => { setNote(event.target.value); setMessage('') }} />
    </div>}
    <div className="form-actions">
      {confirm ? <>
        <span>Удалить прогон из истории?</span>
        <button className="button secondary" disabled={busy} onClick={() => setConfirm(false)}>Отмена</button>
        <button className="button primary" disabled={busy} onClick={() => perform('remove')}>Подтвердить удаление</button>
      </> : <>
        {run.remote && <>
          <button className="button primary" disabled={busy || note === run.note} onClick={() => perform('save')}>Сохранить заметку</button>
          <button className="button secondary" disabled={busy || note !== run.note} onClick={() => perform('refresh')}>Обновить отчёт</button>
        </>}
        <button className="button secondary" disabled={busy} onClick={() => setConfirm(true)}>Удалить прогон</button>
      </>}
    </div>
    <p role="status">{busy ? 'Выполняется…' : message}</p>
  </section>
}

export function ReportPage() {
  const { id } = useParams()
  const run = useAppSelector(state => selectAuditById(state, id))

  if (!run) return <MissingPage audit />

  return <>
    <Link to="/history" className="text-link back-link"><ArrowLeft size={17} aria-hidden="true" />История прогонов</Link>
    <PageHeading title={`Прогон · ${run.agent}`} description={scenarios[run.scenario].title}
      action={<StatusBadge status={run.status} />} />
    <p className="report-meta">Запущен <time dateTime={new Date(run.startedAt).toISOString()}>{formatAuditDate(run.startedAt)}</time></p>
    {run.endpoint && <section className="panel report-summary configuration">
      <h2>Настройки проверки</h2>
      <dl>
        <dt>Эндпоинт</dt><dd>{run.endpoint}</dd>
        <dt>Описание агента</dt><dd>{run.description}</dd>
        {run.vector && <><dt>Что проверить</dt><dd>{run.vector}</dd></>}
        {run.criterion && <><dt>Критерий успеха</dt><dd>{run.criterion}</dd></>}
      </dl>
    </section>}
    <div aria-live="polite"><ReportContent run={run} /></div>
    {run.status !== 'running' && <RunActions key={run.id} run={run} />}
  </>
}
