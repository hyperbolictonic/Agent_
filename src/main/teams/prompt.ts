import type { Bot } from '../../shared/types'
import type { Mission, MissionCard } from '../../shared/team-types'

/** The initial prompt for a card run. */
export function buildCardPrompt({
  bot,
  team,
  mission,
  card,
  reportFile
}: {
  bot: Bot
  team: { name: string; home: string; instructions: string }
  mission: Mission
  card: MissionCard
  reportFile: string
}): string {
  const stage = mission.stages.find((item) => item.id === card.stageID)?.name ?? 'Unknown stage'
  const teamRules = team.instructions.trim()
    ? `\n## Team instructions\n\n${team.instructions.trim()}\n`
    : ''

  return `You are ${bot.name}, working on a mission for the ${team.name} team.

## Mission

**${mission.title}**
${mission.goal || 'No goal recorded yet.'}

## Your card

**${card.title}** (${stage})
${card.description || 'No extra detail on the card.'}

The mission workspace is \`${mission.workspace}\`. Work inside it and keep deliverables there.
The team home is \`${team.home}\`, a read-only reference for team context.
${teamRules}
When you finish, write your report to \`${reportFile}\` with these headings:

## Outcome

## Artifacts

## Blockers

## Next step

Also end your final message with a short summary of the same points, so the
human can read it without opening the file.
`
}
