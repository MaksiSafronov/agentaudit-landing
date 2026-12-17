import { configureStore, createAsyncThunk, createListenerMiddleware, createSlice, nanoid, type PayloadAction } from '@reduxjs/toolkit'
import { useDispatch, useSelector } from 'react-redux'
import { isConnectedReport, isScenarioId, validateConfiguration, type AuditInput, type AuditRun, type ConnectedReport } from './model'

export const storageKey = 'agentaudit:runs:v1'
export const mockDuration = 1800
const apiBaseUrl = import.meta.env.VITE_AUDIT_API_URL?.trim().replace(/\/+$/, '')
export const defaultAgentEndpoint = import.meta.env.VITE_STUDY_AGENT_URL?.trim() || ''

function isTimestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 8.64e15
}

function isAuditRun(value: unknown): value is AuditRun {
  if (!value || typeof value !== 'object') return false
  const run = value as Record<string, unknown>

  return typeof run.id === 'string' && typeof run.agent === 'string' && isScenarioId(run.scenario)
    && (run.status === 'running' || run.status === 'completed' || run.status === 'failed')
    && typeof run.endpoint === 'string' && typeof run.description === 'string'
    && (run.vector === undefined || typeof run.vector === 'string')
    && (run.criterion === undefined || typeof run.criterion === 'string')
    && (run.note === undefined || typeof run.note === 'string')
    && (run.remote === undefined || typeof run.remote === 'boolean')
    && (run.report === undefined || isConnectedReport(run.report))
    && (run.error === undefined || typeof run.error === 'string')
    && !Object.values(validateConfiguration(run.endpoint, run.description, run.scenario, run.vector ?? '', run.criterion ?? '')).some(Boolean)
    && typeof run.simulateError === 'boolean' && isTimestamp(run.startedAt) && isTimestamp(run.finishesAt)
}

type StorageAdapter = Pick<Storage, 'getItem' | 'setItem'>

function readRuns(storage?: StorageAdapter): AuditRun[] {
  try {
    const raw = storage?.getItem(storageKey)
    if (raw == null) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const runs = parsed.filter(isAuditRun)
    if (runs.length !== parsed.length) saveRuns(storage, runs)
    return runs
  } catch {
    return []
  }
}

function saveRuns(storage: StorageAdapter | undefined, runs: AuditRun[]) {
  try {
    storage?.setItem(storageKey, JSON.stringify(runs))
  } catch {
    // Keep the workspace usable when local storage is unavailable.
  }
}

function browserStorage() {
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}

type AuditState = { audits: AuditRun[] }

export const selectAudits = (state: AuditState) => state.audits
export const selectAuditById = (state: AuditState, id: string | undefined) =>
  selectAudits(state).find(run => run.id === id)

function workspaceKey() {
  const storage = browserStorage()
  if (!storage) throw new Error('Для серверной истории разрешите хранение данных в браузере.')
  const name = 'agentaudit:workspace:v1'
  const saved = storage.getItem(name)
  if (saved) return saved
  const key = nanoid(43)
  storage.setItem(name, key)
  return key
}

async function request(method: string, id = '', data?: object) {
  const headers: Record<string, string> = { 'X-Workspace-Key': workspaceKey() }
  if (data) headers['Content-Type'] = 'application/json'
  const suffix = id ? '/' + encodeURIComponent(id) : ''
  const response = await fetch(apiBaseUrl + '/api/audits' + suffix, {
    method, headers, body: JSON.stringify(data), signal: AbortSignal.timeout(25000),
  })
  if (response.status === 204) return
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(body?.error || 'Ошибка API: HTTP ' + response.status)
  return body as unknown
}

function remoteRun(body: unknown): AuditRun {
  if (!isAuditRun(body) || body.status !== 'completed' || !body.report) {
    throw new Error('Некорректный ответ API.')
  }
  return { ...body, remote: true }
}

export const loadHistory = createAsyncThunk('history/load', async () => {
  const rows = await request('GET')
  if (!Array.isArray(rows)) throw new Error('Не удалось прочитать историю.')
  return rows.map(remoteRun)
})

export const updateNote = createAsyncThunk('history/note', async ({ id, note }: { id: string; note: string }) =>
  remoteRun(await request('PATCH', id, { note })))

export const refreshRun = createAsyncThunk('history/read', async (id: string) =>
  remoteRun(await request('GET', id)))

export const removeRun = createAsyncThunk('history/delete', async (run: AuditRun) => {
  if (run.remote) await request('DELETE', run.id)
  return run.id
})

type SyncState = 'local' | 'loading' | 'connected' | 'offline'
const sync = createSlice({
  name: 'sync',
  initialState: 'local' as SyncState,
  reducers: {},
  extraReducers: builder => builder
    .addCase(loadHistory.pending, () => 'loading' as const)
    .addCase(loadHistory.fulfilled, () => 'connected' as const)
    .addCase(loadHistory.rejected, () => 'offline' as const),
})

const fetchAuditOutcome = createAsyncThunk<ConnectedReport | AuditRun | undefined, AuditRun, { rejectValue: string; state: { sync: SyncState } }>(
  'audits/fetchOutcome',
  async (run, { rejectWithValue, getState }) => {
    if (getState().sync === 'connected') {
      try {
        return remoteRun(await request('POST', '', run))
      } catch (error) {
        return rejectWithValue(error instanceof Error ? error.message : 'Ошибка API.')
      }
    }
    if (apiBaseUrl) {
      try {
        const response = await fetch(`${apiBaseUrl}/api/audits`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: run.endpoint, scenario: run.scenario, simulateError: run.simulateError }),
          signal: AbortSignal.timeout(25000),
        })
        const body = await response.json()
        if (!response.ok) return rejectWithValue(typeof body?.error === 'string' ? body.error : 'Ошибка API проверки.')
        if (!isConnectedReport(body)) return rejectWithValue('API вернул отчёт неизвестного формата.')
        return body
      } catch {
        return rejectWithValue('Не удалось получить ответ от API проверки.')
      }
    }
    if (import.meta.env.MODE !== 'test') return rejectWithValue('Для кабинета не настроен адрес API.')

    const delay = Math.min(mockDuration, Math.max(0, run.finishesAt - Date.now()))
    if (delay > 0) await new Promise<void>(resolve => setTimeout(resolve, delay))
    if (run.simulateError) return rejectWithValue('')
    return undefined
  },
)

function replaceRun(state: AuditRun[], action: PayloadAction<AuditRun>) {
  const index = state.findIndex(run => run.id === action.payload.id)
  if (index >= 0) state[index] = action.payload
}

const auditsSlice = createSlice({
  name: 'audits',
  initialState: [] as AuditRun[],
  reducers: {
    start: {
      prepare(input: AuditInput) {
        const startedAt = Date.now()
        const payload: AuditRun = {
          ...input,
          agent: input.agent.trim(),
          id: nanoid(),
          status: 'running',
          startedAt,
          finishesAt: startedAt + mockDuration,
        }
        return { payload }
      },
      reducer(state, action: PayloadAction<AuditRun>) {
        state.unshift(action.payload)
      },
    },
  },
  extraReducers: builder => builder
    .addCase(loadHistory.fulfilled, (state, action) => {
      const ids = new Set(action.payload.map(run => run.id))
      const local = state.filter(run => !run.remote && !ids.has(run.id))
      return [...action.payload, ...local].sort((a, b) => b.startedAt - a.startedAt)
    })
    .addCase(removeRun.fulfilled, (state, action) => state.filter(run => run.id !== action.payload))
    .addCase(updateNote.fulfilled, replaceRun)
    .addCase(refreshRun.fulfilled, replaceRun)
    .addCase(fetchAuditOutcome.fulfilled, (state, action) => {
      const run = state.find(run => run.id === action.meta.arg.id)
      if (run?.status === 'running') {
        run.status = 'completed'
        if (action.payload && 'id' in action.payload) Object.assign(run, action.payload)
        else if (action.payload) run.report = action.payload
      }
    })
    .addCase(fetchAuditOutcome.rejected, (state, action) => {
      const run = state.find(run => run.id === action.meta.arg.id)
      if (run?.status === 'running') {
        run.status = 'failed'
        if (action.payload) run.error = action.payload
      }
    }),
})

export const { start } = auditsSlice.actions

export function createAppStore(storage: StorageAdapter | undefined = browserStorage()) {
  const listener = createListenerMiddleware()
  const store = configureStore({
    reducer: { audits: auditsSlice.reducer, sync: sync.reducer },
    middleware: getDefaultMiddleware => getDefaultMiddleware().prepend(listener.middleware),
    preloadedState: { audits: readRuns(storage) },
  })

  let lastSaved = store.getState().audits
  store.subscribe(() => {
    const current = store.getState().audits
    if (current === lastSaved) return
    lastSaved = current
    saveRuns(storage, current)
  })
  listener.startListening({
    actionCreator: start,
    effect: action => { void store.dispatch(fetchAuditOutcome(action.payload)) },
  })
  function resume() {
    for (const run of selectAudits(store.getState())) {
      if (run.status === 'running') void store.dispatch(fetchAuditOutcome(run))
    }
  }
  if (apiBaseUrl && storage === browserStorage() && storage) {
    void store.dispatch(loadHistory()).then(resume)
  } else resume()
  return store
}

type AppStore = ReturnType<typeof createAppStore>
export const useAppDispatch = useDispatch.withTypes<AppStore['dispatch']>()
export const useAppSelector = useSelector.withTypes<ReturnType<AppStore['getState']>>()
