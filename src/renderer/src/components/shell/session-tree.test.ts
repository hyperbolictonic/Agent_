import { describe, expect, it } from 'vitest'
import type { Chat } from '../../../../shared/chat-types'
import type { Project } from '../../../../shared/project-types'
import type { SessionSummary } from '../../../../shared/types'
import { buildSessionTree } from './session-tree'

function session(id: string, title: string, updatedAt: number): SessionSummary {
  return { id, botID: 'alpha', title, createdAt: 0, updatedAt }
}

function chat(sessionID: string, projectID?: string): Chat {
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
  session('loose', 'Loose notes', 10),
  session('nested', 'Nested task', 20),
  session('other', 'Other task', 5)
]
const chats = [chat('loose'), chat('nested', 'site'), chat('other', 'site')]
const projects = [project('site', 'Marketing site', 1)]

const none = (): boolean => false

describe('buildSessionTree', () => {
  it('keeps loose sessions at the top level and nests project sessions', () => {
    const items = buildSessionTree({
      sessions,
      chats,
      projects,
      query: '',
      agentFilter: null,
      isActive: none
    })
    expect(items.map((item) => item.kind)).toEqual(['project', 'session'])
    const group = items.find((item) => item.kind === 'project')
    expect(group?.kind === 'project' ? group.sessions.map((item) => item.id) : []).toEqual([
      'nested',
      'other'
    ])
  })

  it('keeps every session when the project name matches', () => {
    const items = buildSessionTree({
      sessions,
      chats,
      projects,
      query: 'marketing',
      agentFilter: null,
      isActive: none
    })
    expect(items.map((item) => item.kind)).toEqual(['project'])
    const group = items[0]
    expect(group.kind === 'project' ? group.sessions.map((item) => item.id) : []).toEqual([
      'nested',
      'other'
    ])
  })

  it('filters session titles inside a project and drops empty groups', () => {
    const items = buildSessionTree({
      sessions,
      chats,
      projects,
      query: 'nested',
      agentFilter: null,
      isActive: none
    })
    expect(
      items.map((item) => (item.kind === 'session' ? item.session.id : item.project.id))
    ).toEqual(['site'])
    const group = items[0]
    expect(group.kind === 'project' ? group.sessions.map((item) => item.id) : []).toEqual([
      'nested'
    ])
  })

  it('floats a project holding the active session above loose sessions', () => {
    const items = buildSessionTree({
      sessions,
      chats,
      projects,
      query: '',
      agentFilter: null,
      isActive: (item) => item.id === 'other'
    })
    expect(items[0].kind).toBe('project')
  })

  it('applies the agent filter to loose and nested sessions', () => {
    const filtered = buildSessionTree({
      sessions,
      chats,
      projects,
      query: '',
      agentFilter: 'bot:beta',
      isActive: none
    })
    expect(filtered).toEqual([])
  })
})
