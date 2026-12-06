import type { OpenCodePort } from '../opencode/port'
import { DirectoryBridge } from '../opencode/adapter/directory-bridge'
import { buildBridgeTools } from './bridge-tools'
import type { ToolboxService } from './service'

/**
 * Exposes the Toolbox to OpenCode with one client-MCP registration per session
 * directory, deferring the work to the shared directory bridge.
 */
export class ToolboxBridge extends DirectoryBridge {
  constructor(toolbox: ToolboxService, port: OpenCodePort, now: () => number = () => Date.now()) {
    super('toolbox', port, () => buildBridgeTools(toolbox), now)
  }
}
