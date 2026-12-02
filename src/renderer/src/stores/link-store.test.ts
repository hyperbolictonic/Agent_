import { beforeEach, describe, expect, it } from 'vitest'
import { useLinkStore } from './link-store'

const owner = 'ses_owner'

function reset(): void {
  for (const key of Object.keys(useLinkStore.getState().links)) {
    useLinkStore.getState().unlink(key)
  }
}

describe('session links', () => {
  beforeEach(reset)

  it('links a session with queue delivery by default', () => {
    useLinkStore.getState().link(owner, 'ses_a', 'Reading downloads')
    const link = useLinkStore.getState().links[owner]
    expect(link.sessionID).toBe('ses_a')
    expect(link.delivery).toBe('queue')
    expect(link.projectID).toBeUndefined()
  })

  it('keeps the handoff project so a second session is refused', () => {
    useLinkStore.getState().link(owner, 'ses_child', 'Handoff: verify', 'queue', 'proj_1')
    expect(useLinkStore.getState().links[owner].projectID).toBe('proj_1')
  })

  it('keeps delivery and project when re-linking the same session', () => {
    useLinkStore.getState().link(owner, 'ses_child', 'Handoff: verify', 'queue', 'proj_1')
    useLinkStore.getState().setDelivery(owner, 'steer')
    useLinkStore.getState().link(owner, 'ses_child', 'Renamed')
    const link = useLinkStore.getState().links[owner]
    expect(link.delivery).toBe('steer')
    expect(link.projectID).toBe('proj_1')
    expect(link.title).toBe('Renamed')
  })

  it('drops the project when linking somewhere else', () => {
    useLinkStore.getState().link(owner, 'ses_child', 'Handoff: verify', 'queue', 'proj_1')
    useLinkStore.getState().link(owner, 'ses_other', 'Elsewhere')
    const link = useLinkStore.getState().links[owner]
    expect(link.sessionID).toBe('ses_other')
    expect(link.projectID).toBeUndefined()
    expect(link.delivery).toBe('queue')
  })

  it('ignores a session linking to itself', () => {
    useLinkStore.getState().link(owner, owner, 'Self')
    expect(useLinkStore.getState().links[owner]).toBeUndefined()
  })
})
