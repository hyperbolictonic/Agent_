import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { ChatTurn } from '../../shared/types'
import type { CapturedReport } from '../../shared/team-types'
import type { OpenCodePort } from '../opencode/port'
import type { CardRegistry } from './cards'
import type { MissionRegistry } from './missions'

/** Folder inside a mission workspace where runs leave their reports. */
const REPORT_FOLDER = '.bot-factory/reports'

/** Where a card run should write its report. */
export function reportPath(workspace: string, cardID: string): string {
  return join(workspace, REPORT_FOLDER, `${cardID}.md`)
}

/** The last assistant reply's text, used when no report file was written. */
export function lastAssistantText(turns: ChatTurn[]): string | null {
  const last = turns.filter((turn) => turn.role === 'assistant').at(-1)
  if (!last) return null
  const text = last.parts
    .filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('\n\n')
    .trim()
  return text || null
}

/** Read a report file, or null when the run did not write one. */
async function readReport(path: string): Promise<string | null> {
  try {
    const text = await readFile(path, 'utf8')
    return text.trim() || null
  } catch {
    return null
  }
}

/** Capture card reports from the report file, falling back to the transcript. */
export class ReportService {
  constructor(
    private readonly missions: MissionRegistry,
    private readonly cards: CardRegistry,
    private readonly port: OpenCodePort
  ) {}

  /** Capture one card's report and store it on the card. */
  async capture(missionID: string, cardID: string): Promise<CapturedReport> {
    const mission = await this.missions.getMission(missionID)
    const card = mission.cards.find((item) => item.id === cardID)
    if (!card) throw new Error('Card not found')

    const fromFile = await readReport(reportPath(mission.workspace, card.id))
    const fromRun =
      fromFile || !card.runSessionID
        ? null
        : lastAssistantText(await this.port.messages(card.runSessionID))
    const report = fromFile ?? fromRun
    if (!report) throw new Error('No report yet: run the card or add a report file')

    const updated = await this.cards.setCardReport(mission.id, card.id, report)
    return { mission: updated, report, source: fromFile ? 'file' : 'transcript' }
  }

  /** Capture the report of a run that just finished; true when one landed. */
  async captureRun(sessionID: string): Promise<boolean> {
    const run = await this.cards.findCardByRun(sessionID)
    if (!run) return false
    try {
      await this.capture(run.mission.id, run.card.id)
      return true
    } catch {
      return false
    }
  }
}
