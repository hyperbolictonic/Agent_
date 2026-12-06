import { DirectoryBridge } from '../opencode/adapter/directory-bridge'
import type { OpenCodePort } from '../opencode/port'
import { buildScheduleTools, type ScheduleProposePort } from './bridge-tools'

/**
 * Exposes the schedule proposal tool to OpenCode beside the Toolbox bridge, so an
 * agent can ask for a recurring job without being able to create one.
 */
export class ScheduleBridge extends DirectoryBridge {
  constructor(
    proposals: ScheduleProposePort,
    port: OpenCodePort,
    now: () => number = () => Date.now()
  ) {
    super('schedules', port, () => buildScheduleTools(proposals), now)
  }
}
