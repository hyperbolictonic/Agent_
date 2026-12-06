import { describe, expect, it } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { ScheduleProposal } from '../../shared/schedule-proposal-types'
import { ScheduleProposalStore } from './proposals-store'

const NOW = 1_700_000_000_000

/** A stored proposal with every field set, so a round-trip proves the schema. */
function proposal(patch: Partial<ScheduleProposal> = {}): ScheduleProposal {
  return {
    id: 'prop-1',
    name: 'Nightly review',
    botID: 'bot-1',
    runKind: 'agent',
    toolID: null,
    toolVersion: null,
    toolInput: null,
    projectID: null,
    prompt: 'Review the workspace.',
    cron: '0 9 * * *',
    reportSessionID: null,
    reportMode: 'none',
    sessionRotationDays: 0,
    sessionRetention: 3,
    reason: 'The brief asks for a morning check.',
    sessionID: null,
    createdAt: NOW,
    status: 'pending',
    decidedAt: null,
    ...patch
  }
}

describe('ScheduleProposalStore', () => {
  it('round-trips one proposal, including its null fields', () => {
    const store = new ScheduleProposalStore(':memory:')
    const row = proposal()

    store.insert(row)

    expect(store.get('prop-1')).toEqual(row)
    expect(store.get('missing')).toBeNull()
  })

  it('lists newest first and filters by status', () => {
    const store = new ScheduleProposalStore(':memory:')
    store.insert(proposal({ id: 'old', createdAt: NOW - 1_000 }))
    store.insert(proposal({ id: 'new', createdAt: NOW + 1_000 }))
    store.insert(proposal({ id: 'done', createdAt: NOW, status: 'approved', decidedAt: NOW }))

    expect(store.list().map((row) => row.id)).toEqual(['new', 'done', 'old'])
    expect(store.list('approved').map((row) => row.id)).toEqual(['done'])
    expect(store.list('pending').map((row) => row.id)).toEqual(['new', 'old'])
  })

  it('records a decision without changing the request', () => {
    const store = new ScheduleProposalStore(':memory:')
    store.insert(proposal())

    store.setStatus('prop-1', 'rejected', NOW + 500)

    expect(store.get('prop-1')).toMatchObject({
      status: 'rejected',
      decidedAt: NOW + 500,
      prompt: 'Review the workspace.',
      reason: 'The brief asks for a morning check.'
    })
  })

  it('round-trips a tool proposal and moves only its pin', () => {
    const store = new ScheduleProposalStore(':memory:')
    const row = proposal({
      runKind: 'tool',
      botID: '',
      prompt: '',
      toolID: 'tool-1',
      toolVersion: 4,
      toolInput: { path: 'README.md' }
    })
    store.insert(row)

    store.setToolVersion('prop-1', 5)

    expect(store.get('prop-1')).toEqual({ ...row, toolVersion: 5 })
  })

  it('adds the tool columns to an older proposal table', () => {
    const folder = mkdtempSync(join(tmpdir(), 'proposal-store-'))
    const file = join(folder, 'schedules.db')
    const old = new DatabaseSync(file)
    old.exec(`
      CREATE TABLE schedule_proposals (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, botID TEXT NOT NULL,
        projectID TEXT, prompt TEXT NOT NULL, cron TEXT NOT NULL,
        reportSessionID TEXT, reportMode TEXT NOT NULL,
        sessionRotationDays INTEGER, sessionRetention INTEGER NOT NULL,
        reason TEXT NOT NULL DEFAULT '', sessionID TEXT,
        createdAt INTEGER NOT NULL, status TEXT NOT NULL, decidedAt INTEGER
      );
    `)
    old.close()

    const store = new ScheduleProposalStore(file)
    const row = proposal({
      runKind: 'tool',
      botID: '',
      prompt: '',
      toolID: 'tool-1',
      toolVersion: 2,
      toolInput: {}
    })
    store.insert(row)

    expect(store.get('prop-1')).toEqual(row)
  })
})
