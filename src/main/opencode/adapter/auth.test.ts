import { EventEmitter } from 'node:events'
import type { ChildProcess } from 'node:child_process'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const spawn = vi.fn()

vi.mock('node:child_process', () => ({ spawn }))

const { OpenCodeAuth } = await import('./auth')

/** A child process the test drives by hand. */
class FakeChild extends EventEmitter {
  readonly stdout = new EventEmitter()
  readonly stderr = new EventEmitter()
  exitCode: number | null = null
  pid = 4242
  kill = vi.fn()
}

const attemptRef = (attemptID: string): { integrationID: string; attemptID: string } => ({
  integrationID: 'opencode-mcp-cli',
  attemptID
})

function started(child: FakeChild, urlWaitMs = 0): InstanceType<typeof OpenCodeAuth> {
  spawn.mockReturnValue(child as unknown as ChildProcess)
  const auth = new OpenCodeAuth(async () => ({ GOOGLE_WORKSPACE_MCP_CLIENT_ID: 'id' }), urlWaitMs)
  return auth
}

/** Give the spawn a moment to attach its listeners before the test speaks. */
function afterSpawn(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 60))
}

beforeEach(() => {
  spawn.mockReset()
})

describe('OpenCodeAuth', () => {
  it('runs the OpenCode CLI in the workspace with the credential environment', async () => {
    const child = new FakeChild()
    const auth = started(child)

    await auth.start('C:/workspace/chat', 'gmail')

    expect(spawn).toHaveBeenCalledWith(
      'opencode',
      ['mcp', 'auth', 'gmail'],
      expect.objectContaining({
        cwd: 'C:/workspace/chat',
        env: expect.objectContaining({ GOOGLE_WORKSPACE_MCP_CLIENT_ID: 'id' })
      })
    )
  })

  it('refuses a server name the shell could interpret', async () => {
    const auth = started(new FakeChild())

    await expect(auth.start('C:/w', 'gmail & calc')).rejects.toThrow(/not a name the sign-in command can take/)
  })

  it('reports a finished run as complete', async () => {
    const child = new FakeChild()
    const auth = started(child)

    const attempt = await auth.start('C:/w', 'gmail')
    child.emit('close', 0)

    expect(await auth.status('C:/w', attemptRef(attempt.attemptID))).toEqual({
      status: 'complete'
    })
  })

  it('reports the CLI output as the reason a run failed', async () => {
    const child = new FakeChild()
    const auth = started(child)

    const attempt = await auth.start('C:/w', 'gmail')
    child.stderr.emit('data', 'MCP server not found: gmail')
    child.emit('close', 1)

    const status = await auth.status('C:/w', attemptRef(attempt.attemptID))

    expect(status.status).toBe('failed')
    expect(status.message).toContain('MCP server not found')
  })

  it('turns a held callback port into an instruction', async () => {
    const child = new FakeChild()
    const auth = started(child)

    const attempt = await auth.start('C:/w', 'gmail')
    child.stderr.emit('data', 'Failed to start server. Is port 19877 in use?')
    child.emit('close', 1)

    const status = await auth.status('C:/w', attemptRef(attempt.attemptID))

    expect(status.status).toBe('failed')
    expect(status.message).toContain('OpenCode is holding the sign-in callback port')
    expect(status.message).not.toContain('19877')
    // Restarting does not clear it, so the message must not suggest that.
    expect(status.message).not.toContain('Restart')
  })

  it('stays pending while the CLI is waiting for the user', async () => {
    const child = new FakeChild()
    const auth = started(child)

    const attempt = await auth.start('C:/w', 'gmail')

    expect(await auth.status('C:/w', attemptRef(attempt.attemptID))).toEqual({
      status: 'pending'
    })
  })

  it('surfaces a sign-in page the CLI prints, without terminal colour', async () => {
    const child = new FakeChild()
    const auth = started(child, 400)
    const page = 'https://accounts.google.com/o/oauth2/auth?x=1'

    const pending = auth.start('C:/w', 'gmail')
    await afterSpawn()
    child.stdout.emit('data', `\u001b[36mOpen\u001b[39m ${page}.`)
    const attempt = await pending

    expect(attempt.url).toBe(page)
  })

  it('forgets a cancelled run instead of leaving it pending', async () => {
    const child = new FakeChild()
    const auth = started(child)

    const attempt = await auth.start('C:/w', 'gmail')
    await auth.cancel('C:/w', attemptRef(attempt.attemptID))

    const status = await auth.status('C:/w', attemptRef(attempt.attemptID))
    expect(status.status).toBe('expired')
  })

  it('expires a run that waited longer than it is allowed', async () => {
    const child = new FakeChild()
    const auth = started(child)
    const attempt = await auth.start('C:/w', 'gmail')
    const later = Date.now() + 11 * 60 * 1000

    vi.spyOn(Date, 'now').mockReturnValue(later)
    const status = await auth.status('C:/w', attemptRef(attempt.attemptID))
    vi.restoreAllMocks()

    expect(status.status).toBe('expired')
  })
})
