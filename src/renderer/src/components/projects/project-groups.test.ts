import { describe, expect, it } from 'vitest'
import type { Chat } from '../../../../shared/chat-types'
import type { Project } from '../../../../shared/project-types'
import type { SessionSummary } from '../../../../shared/types'
import { groupProjectSessions } from './project-groups'

function session(id: string, title: string, updatedAt: number): SessionSummary {
  return { id, botID: 'alpha', title, createdAt: 0, updatedAt }
}

function chat(sessionID: string, projectID: string): Chat {
  return {
    id: `chat-${sessionID}`,
    name: sessionID,
    workspace: 'C:/work',
    sessionID,
    botID: 'alpha',
    projectID,
    participants: [],
    createdAt: 0,
    updatedAt: 0
  }
}

function project(id: string, name: string, updatedAt: number): Project {
  return {
    id,
    name,
    folder: `C:/work/${id}`,
    brief: '',
    participants: [],
    createdAt: 0,
    updatedAt
  }
}

const sessions = [
  session('site-one', 'Site one', 20),
  session('site-two', 'Site two', 10),
  session('docs-one', 'Docs one', 5),
  session('loose', 'Loose notes', 30)
]
const chats = [chat('site-one', 'site'), chat('site-two', 'site'), chat('docs-one', 'docs')]
const projects = [project('site', 'Marketing site', 1), project('docs', 'Docs', 2)]
const none = (): boolean => false

describe('groupProjectSessions', () => {
  it('nests sessions under their project and leaves loose sessions out', () => {
    const groups = groupProjectSessions({ projects, sessions, chats, query: '', isActive: none })
    expect(groups.map((group) => group.project.id)).toEqual(['site', 'docs'])
    expect(groups[0].sessions.map((item) => item.id)).toEqual(['site-one', 'site-two'])
    expect(groups[1].sessions.map((item) => item.id)).toEqual(['docs-one'])
  })

  it('keeps every session when the project name matches', () => {
    const groups = groupProjectSessions({
      projects,
      sessions,
      chats,
      query: 'marketing',
      isActive: none
    })
    expect(groups).toHaveLength(1)
    expect(groups[0].sessions.map((item) => item.id)).toEqual(['site-one', 'site-two'])
  })

  it('filters session titles inside a project and drops empty groups', () => {
    const groups = groupProjectSessions({
      projects,
      sessions,
      chats,
      query: 'docs one',
      isActive: none
    })
    expect(groups).toHaveLength(1)
    expect(groups[0].sessions.map((item) => item.id)).toEqual(['docs-one'])
  })

  it('shows empty projects when there is no query but hides them under a filter', () => {
    const empty = [...projects, project('empty', 'Empty', 0)]
    const shown = groupProjectSessions({
      projects: empty,
      sessions,
      chats,
      query: '',
      isActive: none
    })
    expect(shown.map((group) => group.project.id)).toContain('empty')

    const filtered = groupProjectSessions({
      projects: empty,
      sessions,
      chats,
      query: 'site',
      isActive: none
    })
    expect(filtered.map((group) => group.project.id)).not.toContain('empty')
  })

  it('floats a project holding the active session', () => {
    const groups = groupProjectSessions({
      projects,
      sessions,
      chats,
      query: '',
      isActive: (item) => item.id === 'docs-one'
    })
    expect(groups[0].project.id).toBe('docs')
  })
})
