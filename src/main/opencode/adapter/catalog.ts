import type { AgentOption, ModelOption } from '../../../shared/types'
import type { McpServerInfo } from '../../../shared/mcp'
import { toAgentOption, toModelOption } from '../normalize'
import type { OpenCodeConnection } from './connection'

/** Read models, agents and MCP servers for a workspace from OpenCode. */
export class OpenCodeCatalog {
  constructor(private readonly connection: OpenCodeConnection) {}

  async models(directory: string): Promise<ModelOption[]> {
    const client = await this.connection.connect()
    const result = await client.model.list({ location: { directory } })
    return result.data.filter((model) => model.type === 'chat').map(toModelOption)
  }

  async agents(directory: string): Promise<AgentOption[]> {
    const client = await this.connection.connect()
    const result = await client.agent.list({ location: { directory } })
    return result.data
      .filter((agent) => !agent.hidden && agent.mode !== 'subagent')
      .map(toAgentOption)
  }

  async mcpServers(directory: string): Promise<McpServerInfo[]> {
    const client = await this.connection.connect()
    const result = await client.mcp.list({ location: { directory } })
    return result.data.map((server) => {
      const status = server.status
      return {
        name: server.name,
        title: server.title,
        status: status.status,
        error:
          status.status === 'failed' || status.status === 'needs_auth' ? status.error : undefined,
        integrationID: server.integrationID
      }
    })
  }
}
