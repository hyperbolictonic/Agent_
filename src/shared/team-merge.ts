import type { Team, TeamMember } from './team-types'

/** The roster key for a team member, matching how chat candidates are keyed. */
export function teamMemberKey(member: TeamMember): string {
  return `${member.kind}:${member.id}`
}

/**
 * Every member of the given teams as roster keys, de-duplicated.
 * Applying two teams that share a member adds that member once.
 */
export function teamMemberKeys(teams: Team[]): Set<string> {
  const keys = new Set<string>()
  for (const team of teams) {
    for (const member of team.members) keys.add(teamMemberKey(member))
  }
  return keys
}

/**
 * Combine several team briefs under their own headings, in the order applied.
 * Teams without a brief contribute nothing; the chat still keeps the others.
 */
export function combineTeamBriefs(teams: Team[]): string {
  return teams
    .map((team) => {
      const brief = team.brief.trim()
      return brief ? `### ${team.name}\n\n${brief}` : ''
    })
    .filter(Boolean)
    .join('\n\n')
}
