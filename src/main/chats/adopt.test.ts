import { describe, expect, it, vi, type Mock } from 'vitest'

import type { Chat } from '../../shared/chat-types'
import type { Project } from '../../shared/project-types'
import { adoptIntoEmptyProject } from './adopt'

const project = {
  id: 'p1',
  name: 'Website',
  folder: 'C:/work/site',
  brief: '',
  participants: [],
  createdAt: 0,
  updatedAt: 0
} as Project

/** A chat that already exists for the session being moved. */
const chat = {
  id: 'c1',
  name: 'Session with an agent',
  workspace: 'C:/work/old',
  sessionID: 'ses_1',
  botID: 'bot-1',
  participants: [{ kind: 'agent', id: 'bot-1', name: 'Builder', handle: 'builder' }],
  createdAt: 0,
  updatedAt: 0
} as Chat

function deps(existing: Chat | null): {
  deps: never
  moveSession: Mock
  linkToProject: Mock
  list: Mock
} {
  const moveSession = vi.fn(async () => undefined)
  const linkToProject = vi.fn(async (input: Record<string, unknown>) => ({ ...chat, ...input }))
  const list = vi.fn(async () => (existing ? [existing] : []))
  return {
    deps: { chats: { list, linkToProject }, port: { moveSession } } as never,
    moveSession,
    linkToProject,
    list
  }
}

describe('adoptIntoEmptyProject', () => {
  it('keeps the session agent when the project has no roster of its own', async () => {
    const harness = deps(chat)

    const moved = await adoptIntoEmptyProject(
      harness.deps,
      { sessionID: 'ses_1', projectID: 'p1' },
      project
    )

    expect(harness.moveSession).toHaveBeenCalledWith('ses_1', 'C:/work/site')
    expect(harness.linkToProject).toHaveBeenCalledWith(
      expect.objectContaining({
        botID: 'bot-1',
        projectID: 'p1',
        workspace: 'C:/work/site',
        participants: chat.participants
      })
    )
    expect(moved.botID).toBe('bot-1')
  })

  it('takes the project name when the chat has none to keep', async () => {
    const harness = deps({ ...chat, name: '' })

    await adoptIntoEmptyProject(harness.deps, { sessionID: 'ses_1', projectID: 'p1' }, project)

    expect(harness.linkToProject).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Website' })
    )
  })

  it('still refuses when the session has no agent at all, and moves nothing', async () => {
    const harness = deps(null)

    await expect(
      adoptIntoEmptyProject(harness.deps, { sessionID: 'ses_1', projectID: 'p1' }, project)
    ).rejects.toThrow(/no app agent to keep/i)
    expect(harness.moveSession).not.toHaveBeenCalled()
  })
})
