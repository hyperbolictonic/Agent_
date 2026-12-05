import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ToolRunner } from './runner'
import { ToolStore } from './store'

const roots: string[] = []

async function tempStore(): Promise<ToolStore> {
  const root = await mkdtemp(join(tmpdir(), 'tool-runner-'))
  roots.push(root)
  return new ToolStore(root)
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

/** The code every happy-path tool runs: echo the parsed stdin as JSON. */
const ECHO_CODE = `
const chunks = []
process.stdin.on('data', (chunk) => chunks.push(chunk))
process.stdin.on('end', () => {
  const input = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
  process.stdout.write(JSON.stringify({ echoed: input }))
})
`

/** Create one runnable Node tool under the store. */
async function makeTool(store: ToolStore, id: string, code: string): Promise<void> {
  await store.create({
    id,
    name: 'Test tool',
    description: 'A tool used by the runner tests.',
    category: 'data/format',
    tags: ['test'],
    runtime: 'node',
    entry: 'run.mjs',
    code
  })
}

describe('ToolRunner', () => {
  it('writes JSON to stdin and parses the stdout result', async () => {
    const store = await tempStore()
    await makeTool(store, 'echo-input', ECHO_CODE)
    const runner = new ToolRunner(store)

    const result = await runner.run({
      id: 'echo-input',
      input: { hello: 'world', count: 2 },
      timeoutMs: 5_000
    })

    expect(result.ok).toBe(true)
    expect(result.exitCode).toBe(0)
    expect(result.timedOut).toBe(false)
    expect(result.toolID).toBe('echo-input')
    expect(result.version).toBe(1)
    expect(JSON.parse(result.stdout)).toEqual({ echoed: { hello: 'world', count: 2 } })
    expect(result.stderr).toBe('')
  })

  it('returns a failed result for a non-zero exit without throwing', async () => {
    const store = await tempStore()
    await makeTool(store, 'fails', `process.stderr.write('boom')\nprocess.exit(1)\n`)
    const runner = new ToolRunner(store)

    const result = await runner.run({ id: 'fails', timeoutMs: 5_000 })

    expect(result.ok).toBe(false)
    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain('boom')
  })

  it('kills a hanging tool and reports the timeout', async () => {
    const store = await tempStore()
    await makeTool(store, 'hangs', `setInterval(() => {}, 1_000)\n`)
    const runner = new ToolRunner(store)

    const started = Date.now()
    const result = await runner.run({ id: 'hangs', timeoutMs: 1_000 })

    expect(result.timedOut).toBe(true)
    expect(result.ok).toBe(false)
    expect(result.exitCode).toBeNull()
    expect(Date.now() - started).toBeLessThan(10_000)
  })

  it('refuses a missing or archived tool', async () => {
    const store = await tempStore()
    await makeTool(store, 'echo-input', ECHO_CODE)
    await store.archive('echo-input')
    const runner = new ToolRunner(store)

    await expect(runner.run({ id: 'echo-input' })).rejects.toThrow(/archived/)
    await expect(runner.run({ id: 'missing' })).rejects.toThrow(/not found/)
  })
})
