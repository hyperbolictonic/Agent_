import { describe, expect, it } from 'vitest'

import type { Project } from '../../../../shared/project-types'
import { rosterSummary } from './project-roster'

const project = (patch: Partial<Project>): Project =>
  ({
    id: 'p1',
    name: 'Site',
    folder: 'C:/work/site',
    brief: '',
    participants: [],
    createdAt: 0,
    updatedAt: 0,
    ...patch
  }) as Project

describe('rosterSummary', () => {
  it('counts agents alone', () => {
    expect(rosterSummary(project({ agents: ['a', 'b'] }))).toBe('2 agents')
  })

  it('counts teams alone', () => {
    expect(rosterSummary(project({ teams: [{ id: 't1', name: 'Core' }] }))).toBe('1 team')
  })

  it('joins both, singular and plural reading correctly', () => {
    expect(
      rosterSummary(
        project({ agents: ['a'], teams: [{ id: 't1', name: 'A' }, { id: 't2', name: 'B' }] })
      )
    ).toBe('1 agent · 2 teams')
  })

  it('renders nothing when the project has neither', () => {
    expect(rosterSummary(project({}))).toBe('')
  })
})
