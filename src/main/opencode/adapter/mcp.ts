import { connectClientMcp, type ClientMcpTool } from '@opencode/client/mcp'
import type { ClientMcpHandle } from '../port'
import type { OpenCodeConnection } from './connection'
import { readyWhenListed } from './ready-socket'

/** How long the handshake may take to list the tools before a prompt proceeds. */
const READY_TIMEOUT_MS = 2_000

/**
 * Expose app-side tools to one session directory over client MCP, resolving
 * once the server has listed them so a prompt cannot race the registration.
 */
export async function clientMcp(
  connection: OpenCodeConnection,
  name: string,
  tools: ClientMcpTool[],
  directory: string
): Promise<ClientMcpHandle> {
  const { url, headers } = await connection.endpoint()
  const handshake = readyWhenListed(WebSocket, READY_TIMEOUT_MS, () => {
    console.warn(
      `[opencode] Client MCP tools were not listed within ${READY_TIMEOUT_MS} ms; sessions continue.`
    )
  })

  let handle: ClientMcpHandle
  try {
    handle = connectClientMcp({ url, headers, name, directory, tools, WebSocket: handshake.socket })
  } catch (error) {
    handshake.cancel()
    throw error
  }
  await handshake.ready
  return handle
}
