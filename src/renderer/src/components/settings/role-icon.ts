import { AGENT_ICON_PACKS } from '@/lib/agent-icons'

/** Resolve a role's icon role to the default pack asset and colour. */
export function roleIcon(
  iconRole: string,
  defaultPackID: string | null
): { src?: string; color: string } {
  const preferred = AGENT_ICON_PACKS.find(
    (pack) => pack.id === defaultPackID && pack.roles[iconRole]
  )
  const pack = preferred ?? AGENT_ICON_PACKS.find((item) => item.roles[iconRole])
  return { src: pack?.roles[iconRole], color: pack?.defaultColor ?? '#e7e5e4' }
}
