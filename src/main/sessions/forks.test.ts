import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { SessionFork } from '../../shared/fork-types'
import { SessionForkStore } from './forks'

const NOW = 1_700_000_000_000

/** One complete link, so a round-trip proves every persisted field. */
function link(patch: Partial<SessionFork> = {}): SessionFork {
  return {
    forkID: 'ses_fork_1',
    sourceID: 'ses_source_1',
    mode: 'history',
    createdAt: NOW,
    ...patch
  }
}

let root: string
let file: string
let store: SessionForkStore

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'bot-factory-forks-'))
  file = join(root, 'session-forks.json')
  store = new SessionForkStore(file)
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('SessionForkStore', () => {
  it('round-trips recorded links in order', async () => {
    await store.record(link())
    await store.record(
      link({ forkID: 'ses_fork_2', sourceID: 'ses_source_2', mode: 'briefing', createdAt: NOW + 1 })
    )

    expect(await store.list()).toEqual([
      link(),
      link({ forkID: 'ses_fork_2', sourceID: 'ses_source_2', mode: 'briefing', createdAt: NOW + 1 })
    ])
  })

  it('replaces an existing fork link instead of duplicating it', async () => {
    await store.record(link())
    await store.record(link({ mode: 'briefing', createdAt: NOW + 5 }))

    expect(await store.list()).toEqual([link({ mode: 'briefing', createdAt: NOW + 5 })])
  })

  it('forgets one link and leaves the others', async () => {
    await store.record(link())
    await store.record(link({ forkID: 'ses_fork_2' }))

    await store.forget('ses_fork_1')

    expect((await store.list()).map((fork) => fork.forkID)).toEqual(['ses_fork_2'])
  })

  it('finds every fork of one source and the source of one fork', async () => {
    await store.record(link({ forkID: 'ses_fork_1' }))
    await store.record(link({ forkID: 'ses_fork_2' }))
    await store.record(link({ forkID: 'ses_fork_3', sourceID: 'ses_source_2' }))

    expect((await store.forSource('ses_source_1')).map((fork) => fork.forkID)).toEqual([
      'ses_fork_1',
      'ses_fork_2'
    ])
    expect(await store.sourceOf('ses_fork_3')).toBe('ses_source_2')
    expect(await store.sourceOf('ses_unknown')).toBeNull()
  })

  it('reads a missing file as empty', async () => {
    expect(await store.list()).toEqual([])
  })

  it('reads a corrupt file as empty', async () => {
    await writeFile(file, '{ not json', 'utf8')

    expect(await store.list()).toEqual([])

    await store.record(link())
    expect(await store.list()).toEqual([link()])
  })

  it('keeps the readable rows when one stored row is malformed', async () => {
    await writeFile(
      file,
      JSON.stringify({
        version: 1,
        forks: [link(), { forkID: 'ses_bad', sourceID: 'ses_source_1', mode: 'sideways' }]
      }),
      'utf8'
    )

    expect(await store.list()).toEqual([link()])
  })

  it('persists only ids, the mode and a timestamp', async () => {
    await store.record(link())

    const raw = JSON.parse(await readFile(file, 'utf8')) as { forks: SessionFork[] }
    expect(Object.keys(raw.forks[0]).sort()).toEqual(['createdAt', 'forkID', 'mode', 'sourceID'])
  })
})
