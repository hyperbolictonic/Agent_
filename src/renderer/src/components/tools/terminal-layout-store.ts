import type { GroupLayout } from './terminal-groups'

const PREFIX = 'agent.terminal-layout:'

/** Read a saved layout for a workspace, ignoring anything malformed. */
export function storedLayout(scope: string): GroupLayout | null {
  try {
    const raw = sessionStorage.getItem(`${PREFIX}${scope}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<GroupLayout>
    if (!Array.isArray(parsed.groups) || !Array.isArray(parsed.strip)) return null
    return {
      groups: parsed.groups,
      strip: parsed.strip,
      expandedGroupID: parsed.expandedGroupID ?? null,
      activeTabID: parsed.activeTabID ?? null,
      selectedTabIDs: Array.isArray(parsed.selectedTabIDs) ? parsed.selectedTabIDs : [],
      anchorTabID: parsed.anchorTabID ?? null
    }
  } catch {
    return null
  }
}

/** Persist a workspace's groups for a reload or crash, if storage allows. */
export function rememberLayout(scope: string, layout: GroupLayout): void {
  try {
    sessionStorage.setItem(`${PREFIX}${scope}`, JSON.stringify(layout))
  } catch {
    // Storage can be unavailable or full; grouping is best-effort.
  }
}
