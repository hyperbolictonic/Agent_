import { describe, expect, it } from 'vitest'
import type { ScheduleProposal } from '../../shared/schedule-proposal-types'
import { ScheduleProposalStore } from './proposals-store'

const NOW = 1_700_000_000_000

/** A stored proposal with every field set, so a round-trip proves the schema. */
function proposal(patch: Partial<ScheduleProposal> = {}): ScheduleProposal {
  return {
    id: 'prop-1',
    name: 'Nightly review',
    botID: 'bot-1',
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
})
