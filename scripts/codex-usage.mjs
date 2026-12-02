#!/usr/bin/env node
/**
 * codex-usage.mjs — print the Codex account's rate-limit windows.
 *
 * Talks to `codex app-server` over stdio: initialize, then
 * `account/rateLimits/read`. The plan exposes a 5-hour window, a weekly
 * window, and (on some plans) credits; it has no monthly window.
 *
 *   node scripts/codex-usage.mjs          human summary
 *   node scripts/codex-usage.mjs --json   raw JSON for tooling
 */

import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

const TIMEOUT_MS = 15000

/** The codex CLI without a shell where possible (npm's .cmd shim needs one). */
function codexAppServer() {
  if (process.platform === 'win32') {
    const js =
      process.env.APPDATA &&
      join(process.env.APPDATA, 'npm', 'node_modules', '@openai', 'codex', 'bin', 'codex.js')
    if (js && existsSync(js)) {
      return { command: process.execPath, args: [js, 'app-server'], shell: false }
    }
    return { command: 'codex', args: ['app-server'], shell: true }
  }
  return { command: 'codex', args: ['app-server'], shell: false }
}

function call(method, params) {
  return { jsonrpc: '2.0', method, params }
}

/** Spawn the app-server and resolve the first result for `method`. */
function readLimits() {
  return new Promise((resolve, reject) => {
    const codex = codexAppServer()
    const child = spawn(codex.command, codex.args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: codex.shell
    })
    let buffer = ''
    let settled = false
    const finish = (error, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      child.kill()
      if (error) reject(error)
      else resolve(value)
    }
    const timer = setTimeout(() => finish(new Error('codex app-server timed out')), TIMEOUT_MS)

    const send = (message) => child.stdin.write(`${JSON.stringify(message)}\n`)

    child.stdout.on('data', (chunk) => {
      buffer += chunk.toString()
      let index
      while ((index = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, index).trim()
        buffer = buffer.slice(index + 1)
        if (!line) continue
        let message
        try {
          message = JSON.parse(line)
        } catch {
          continue
        }
        if (message.id === 1 && message.error) {
          finish(new Error(message.error.message ?? 'initialize failed'))
        } else if (message.id === 1) {
          send({ id: 2, ...call('account/rateLimits/read', {}) })
        } else if (message.id === 2) {
          if (message.error) finish(new Error(message.error.message ?? 'rate limit read failed'))
          else finish(null, message.result)
        }
      }
    })
    child.stderr.on('data', (chunk) => {
      const text = chunk.toString().trim()
      if (/not logged in|authentication|login/i.test(text)) finish(new Error(text))
    })
    child.on('error', (error) => finish(error))
    child.stdin.on('error', (error) => finish(error))

    send({
      id: 1,
      ...call('initialize', {
        clientInfo: { name: 'agent-underscore', title: 'Agent_', version: '0.1.0' }
      })
    })
  })
}

/** "4h 58m" for a future epoch-seconds timestamp. */
function until(epochSeconds) {
  const ms = epochSeconds * 1000 - Date.now()
  if (!Number.isFinite(ms) || ms <= 0) return 'now'
  const minutes = Math.floor(ms / 60000)
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const rest = minutes % 60
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${rest}m`
  return `${rest}m`
}

function windowLine(label, window) {
  if (!window) return `  ${label.padEnd(8)} unavailable`
  const used = Math.round(window.usedPercent)
  const remaining = 100 - used
  return `  ${label.padEnd(8)} ${String(remaining).padStart(3)}% left (${used}% used) · resets in ${until(window.resetsAt)}`
}

async function main() {
  let result
  try {
    result = await readLimits()
  } catch (error) {
    console.error(`Codex usage unavailable: ${error instanceof Error ? error.message : error}`)
    process.exitCode = 1
    return
  }

  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(result, null, 2))
    return
  }

  const limits = result.rateLimits ?? {}
  const credits = limits.credits
  const resets = result.rateLimitResetCredits?.availableCount ?? 0
  console.log(`Codex · ${limits.planType ?? 'unknown plan'}`)
  console.log(windowLine('5h', limits.primary))
  console.log(windowLine('Weekly', limits.secondary))
  console.log('  Monthly  not part of this plan')
  console.log(
    `  Credits  ${credits?.hasCredits ? credits.balance : '0'}${resets ? ` · ${resets} full reset${resets === 1 ? '' : 's'} available` : ''}`
  )
}

await main()
