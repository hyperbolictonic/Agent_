import { fail } from './bridge-format'

/** One tool call's arguments, as the MCP client sends them. */
export type BridgeArgs = Record<string, unknown>

/** Read a required string argument within a character budget. */
export function readString(args: BridgeArgs, key: string, max: number): string {
  const value = args[key]
  if (typeof value !== 'string') throw fail('invalid_input', `"${key}" must be a string.`)
  const text = value.trim()
  if (!text) throw fail('invalid_input', `"${key}" must not be empty.`)
  if (value.length > max) throw fail('invalid_input', `"${key}" must be at most ${max} characters.`)
  return text
}

/** Read an optional string argument within a character budget. */
export function readOptionalString(
  args: BridgeArgs,
  key: string,
  max: number
): string | undefined {
  if (args[key] === undefined || args[key] === null) return undefined
  return readString(args, key, max)
}

/** Read an optional integer within an inclusive range. */
export function readOptionalInteger(
  args: BridgeArgs,
  key: string,
  min: number,
  max: number
): number | undefined {
  const value = args[key]
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw fail('invalid_input', `"${key}" must be an integer from ${min} to ${max}.`)
  }
  return value
}

/** Read an optional string argument from a fixed enum. */
export function readOptionalEnum<T extends string>(
  args: BridgeArgs,
  key: string,
  allowed: readonly T[]
): T | undefined {
  const value = args[key]
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw fail('invalid_input', `"${key}" must be one of ${allowed.join(', ')}.`)
  }
  return value as T
}

/** Read an optional plain JSON object argument; arrays are not objects here. */
export function readOptionalObject(
  args: BridgeArgs,
  key: string
): Record<string, unknown> | undefined {
  const value = args[key]
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw fail('invalid_input', `"${key}" must be a JSON object.`)
  }
  return value as Record<string, unknown>
}
