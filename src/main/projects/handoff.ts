import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/** Write HANDOFF.md into a project folder, touching nothing else. */
export async function writeHandoffBrief(directory: string, content: string): Promise<void> {
  const body = content.endsWith('\n') ? content : `${content}\n`
  await writeFile(join(directory, 'HANDOFF.md'), body, 'utf8')
}
