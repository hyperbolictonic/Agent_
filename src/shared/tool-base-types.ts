/** How a tool's entry file is executed: Electron's Node or the platform shell. */
export type ToolRuntime = 'node' | 'shell'

/** One named input a tool accepts, described as a JSON-schema property. */
export interface ToolProperty {
  type: 'string' | 'integer' | 'number' | 'boolean'
  description?: string
  enum?: string[]
}

/** The JSON-schema object a tool uses to describe its inputs. */
export interface ToolInputs {
  type: 'object'
  required: string[]
  properties: Record<string, ToolProperty>
}

/** The shape a tool writes to stdout. */
export type ToolOutput = 'text' | 'json'

/** The reuse decision for a proposed tool. */
export type ToolVerdict = 'reuse' | 'ambiguous' | 'new'
