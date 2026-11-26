import { appConfig } from './config'

/** Every user-facing string this build can render. */
export type LabelKey = keyof typeof appConfig.labels

/** Resolve a label, interpolating `{name}` placeholders. */
export function label(key: LabelKey, vars?: Record<string, string | number>): string {
  const template = appConfig.labels[key]
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match
  )
}
