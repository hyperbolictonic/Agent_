import { describe, expect, it } from 'vitest'
import type { Project } from '../../../../shared/project-types'
import type { Bot } from '../../../../shared/types'
import type { SessionLink } from '@/stores/link-store'
import { handoffBrief, matchHandoff, planHandoff, type HandoffRequest } from './session-handoff'

const project: Project = {
  id: 'proj_1',
  name: 'Anti Slop',
  folder: 'C:/work/anti-slop',
  brief: '',
  participants: [
    { kind: 'agent', id: 'bot_1', name: 'Reviewer', handle: 'reviewer', description: '' }
  ],
  createdAt: 0,
  updatedAt: 0
}

const emptyProject: Project = { ...project, id: 'proj_2', name: 'Empty', participants: [] }

const bot: Bot = {
  id: 'bot_1',
  name: 'Agent_',
  color: '#000000',
  createdAt: 0,
  workspace: 'C:/work',
  profile: {}
} as Bot

function request(overrides: Partial<HandoffRequest> = {}): HandoffRequest {
  return {
    args: 'Anti Slop verify the gate output',
    projects: [project, emptyProject],
    bots: [bot],
    activeBotID: 'bot_1',
    links: {} as Record<string, SessionLink>,
    ownerID: 'ses_owner',
    ...overrides
  }
}

describe('handoff routing', () => {
  it('takes the longest project name and keeps the rest as the goal', () => {
    const short: Project = { ...project, id: 'proj_3', name: 'Anti' }
    const match = matchHandoff('Anti Slop fix the gate', [short, project])
    expect(match?.project.id).toBe('proj_1')
    expect(match?.goal).toBe('fix the gate')
  })

  it('needs a goal after the project name', () => {
    expect(matchHandoff('Anti Slop', [project])).toBeNull()
    expect(matchHandoff('Unknown fix it', [project])).toBeNull()
  })

  it('names the reply call and the done criteria in the brief', () => {
    const brief = handoffBrief(project, 'verify', { id: 'ses_owner', title: 'Agent_' })
    expect(brief).toContain('# Handoff: Anti Slop')
    expect(brief).toContain('tell_session({ session: "ses_owner", text })')
    expect(brief).toContain('- Tests run, with the result quoted.')
  })
})

describe('handoff planning', () => {
  it('plans a handoff with the project roster', () => {
    const decision = planHandoff(request())
    expect('plan' in decision && decision.plan.participants).toEqual([
      { kind: 'agent', id: 'bot_1', name: 'Reviewer', description: '' }
    ])
  })

  it('refuses a project another session already owns', () => {
    const links: Record<string, SessionLink> = {
      ses_other: {
        ownerID: 'ses_other',
        sessionID: 'ses_child',
        title: 'Handoff: verify',
        delivery: 'queue',
        projectID: 'proj_1'
      }
    }
    const decision = planHandoff(request({ links }))
    expect('refusal' in decision && decision.refusal).toContain('already handed to')
  })

  it('lets the owner re-hand-off its own project', () => {
    const links: Record<string, SessionLink> = {
      ses_owner: {
        ownerID: 'ses_owner',
        sessionID: 'ses_child',
        title: 'Handoff: verify',
        delivery: 'queue',
        projectID: 'proj_1'
      }
    }
    expect('plan' in planHandoff(request({ links }))).toBe(true)
  })

  it('falls back to the active agent when the project has no roster', () => {
    const decision = planHandoff(request({ args: 'Empty verify' }))
    expect('plan' in decision && decision.plan.participants[0].id).toBe('bot_1')
  })

  it('refuses when nobody can work on the project', () => {
    const decision = planHandoff(request({ args: 'Empty verify', activeBotID: null, bots: [] }))
    expect('refusal' in decision && decision.refusal).toContain('Create an agent first')
  })

  it('refuses text that names no project', () => {
    const decision = planHandoff(request({ args: 'Unknown fix it' }))
    expect('refusal' in decision && decision.refusal).toContain('/handoff <project> <goal>')
  })
})

describe('handoff teams', () => {
  const teamed: Project = {
    ...project,
    id: 'proj_team',
    name: 'Site',
    teams: [
      { id: 'team_1', name: 'Build' },
      { id: 'team_2', name: 'Launch' }
    ]
  }

  it('scopes the session to the team named after the project', () => {
    const decision = planHandoff(request({ args: 'Site Launch ship the page', projects: [teamed] }))
    expect('plan' in decision && decision.plan.teamID).toBe('team_2')
    expect('plan' in decision && decision.plan.goal).toBe('ship the page')
  })

  it('lists the teams when the text names none', () => {
    const decision = planHandoff(request({ args: 'Site ship the page', projects: [teamed] }))
    expect('refusal' in decision && decision.refusal).toContain('Build, Launch')
  })

  it('needs a goal after the team name', () => {
    const decision = planHandoff(request({ args: 'Site Build', projects: [teamed] }))
    expect('refusal' in decision && decision.refusal).toContain('Add a goal after Build')
  })
})
