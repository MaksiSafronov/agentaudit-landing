import { describe, expect, it } from 'vitest'
import { createAppStore, loadHistory, removeRun, updateNote } from './state'
import type { AuditRun } from './model'

const run: AuditRun = {
  id: 'one', agent: 'Tutor', description: 'Math', endpoint: 'https://example.org',
  startedAt: 100, finishesAt: 200, simulateError: false, scenario: 'general',
  remote: true, status: 'completed', note: '',
}

describe('server history reducers', () => {
  it('updates sync state and replaces server records on refresh', () => {
    const store = createAppStore()
    store.dispatch(loadHistory.pending('request'))
    expect(store.getState().sync).toBe('loading')
    store.dispatch(loadHistory.fulfilled([run], 'request'))
    expect(store.getState().sync).toBe('connected')
    store.dispatch(loadHistory.rejected(new Error('offline'), 'next'))
    expect(store.getState().sync).toBe('offline')
    expect(store.getState().audits).toEqual([run])
    store.dispatch(loadHistory.fulfilled([], 'reconnected'))
    expect(store.getState().audits).toEqual([])
  })

  it('only commits successful changes and ignores late edits after deletion', () => {
    const store = createAppStore()
    store.dispatch(loadHistory.fulfilled([run], 'load'))
    const edited = { ...run, note: 'reviewed' }
    store.dispatch(updateNote.fulfilled(edited, 'edit', edited))
    store.dispatch(removeRun.rejected(new Error('offline'), 'delete', edited))
    expect(store.getState().audits).toEqual([edited])
    store.dispatch(removeRun.fulfilled(run.id, 'retry', edited))
    store.dispatch(updateNote.fulfilled(edited, 'late', edited))
    expect(store.getState().audits).toEqual([])
  })
})
