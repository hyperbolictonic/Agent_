import { describe, expect, it } from 'vitest'
import type { Chat } from '../../../../shared/chat-types'
import type { Project } from '../../../../shared/project-types'
import type { SessionSummary } from '../../../../shared/types'
import {
  addressedMessage,
  resolveSubmission,
  sessionCandidates,
  sessionHandle,
  type SessionCandidate
} from './session-candidates'

const session = (id: string, title: string, updatedAt = 0): SessionSummary => ({
  id,
  botID: 'bot-1',
  title,
  createdAt: 0,
  updatedAt
})

const project = (id: string, name: string): Project =>
  ({
    id,
    name,
    folder: `/tmp/${id}`,
    brief: '',
    participants: [],
    createdAt: 0,
    updatedAt: 0
  }) as Project

const chat = (sessionID: string, projectID?: string): Chat => ({ sessionID, projectID }) as Chat

describe('session handles', () => {
  it('slugs a title and suffixes collisions', () => {
    const taken = new Set<string>()
    expect(sessionHandle('Anti-slop maintainer', taken)).toBe('anti-slop-maintainer')
    expect(sessionHandle('Anti-slop maintainer', taken)).toBe('anti-slop-maintainer-2')
    expect(sessionHandle('***', taken)).toBe('session')
  })
})

describe('session candidates', () => {
  it('lists sessions with their project and excludes the active one', () => {
    const candidates = sessionCandidates({
      sessions: [session('ses_a', 'Agent_'), session('ses_b', 'Anti-slop', 5)],
      projects: [project('p1', 'Agent_'), project('p2', 'opencode-anti-slop')],
      chats: [chat('ses_a', 'p1'), chat('ses_b', 'p2')],
      excludeID: 'ses_a'
    })
    expect(candidates.map((item) => item.title)).toEqual(['Anti-slop'])
    expect(candidates[0].project).toBe('opencode-anti-slop')
    expect(candidates[0].handle).toBe('anti-slop')
  })

  it('puts the current project first, then recency', () => {
    const candidates = sessionCandidates({
      sessions: [
        session('ses_a', 'Old', 1),
        session('ses_b', 'Current recent', 2),
        session('ses_c', 'Current older', 3)
      ],
      projects: [project('p1', 'Here'), project('p2', 'Elsewhere')],
      chats: [chat('ses_a', 'p2'), chat('ses_b', 'p1'), chat('ses_c', 'p1')],
      currentProjectID: 'p1'
    })
    expect(candidates.map((item) => item.title)).toEqual(['Current older', 'Current recent', 'Old'])
  })

  it('keeps a session without a project and keeps titles unique', () => {
    const candidates = sessionCandidates({
      sessions: [session('ses_a', 'Same'), session('ses_b', 'Same')],
      projects: [],
      chats: []
    })
    expect(candidates.map((item) => item.handle)).toEqual(['same', 'same-2'])
    expect(candidates[0].project).toBeUndefined()
  })

  it('splits a leading #handle into its target and the message', () => {
    const candidates = sessionCandidates({
      sessions: [session('ses_a', 'Anti-slop')],
      projects: [],
      chats: []
    })
    expect(addressedMessage('#anti-slop verify #41', candidates)).toEqual({
      session: candidates[0],
      text: 'verify #41'
    })
    expect(addressedMessage('#missing do it', candidates)).toBeNull()
    expect(addressedMessage('do it', candidates)).toBeNull()
  })

  it('resolves # and /tell to a session, and leaves the rest as a message', () => {
    const candidates = sessionCandidates({
      sessions: [session('ses_a', 'Anti-slop')],
      projects: [],
      chats: []
    })
    expect(resolveSubmission('#anti-slop verify', candidates)).toEqual({
      kind: 'session',
      sessionID: 'ses_a',
      text: 'verify'
    })
    expect(resolveSubmission('/tell #anti-slop verify', candidates)).toEqual({
      kind: 'session',
      sessionID: 'ses_a',
      text: 'verify'
    })
    expect(resolveSubmission('/tell anti-slop verify', candidates)).toEqual({
      kind: 'session',
      sessionID: 'ses_a',
      text: 'verify'
    })
    expect(resolveSubmission('#missing verify', candidates)).toEqual({
      kind: 'message',
      text: '#missing verify'
    })
    expect(resolveSubmission('/tell missing verify', candidates)).toEqual({
      kind: 'message',
      text: '/tell missing verify'
    })
  })

  it('routes local commands to the composer', () => {
    const candidates: SessionCandidate[] = []
    expect(resolveSubmission('/stop', candidates)).toEqual({
      kind: 'command',
      name: 'stop',
      args: ''
    })
    expect(resolveSubmission('/rename Launch page', candidates)).toEqual({
      kind: 'command',
      name: 'rename',
      args: 'Launch page'
    })
    expect(resolveSubmission('/zzz do it', candidates)).toEqual({
      kind: 'message',
      text: '/zzz do it'
    })
  })
})
