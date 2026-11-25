import type { AgentOption, ModelOption } from '../../../shared/types'
import { toAgentOption, toModelOption } from '../normalize'
import type { OpenCodeConnection } from './connection'

/** Read models and agents for a workspace from OpenCode. */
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
}
