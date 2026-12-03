const ESC = String.fromCharCode(27)
const BEL = String.fromCharCode(7)
const CSI = new RegExp(`${ESC}\\[[0-?]*[ -/]*[@-~]`, 'g')
const OSC = new RegExp(`${ESC}\\][^${BEL}${ESC}]*(?:${BEL}|${ESC}\\\\)`, 'g')

/** Strip the escape sequences xterm understands, keeping the visible text. */
function plainText(buffer: string): string {
  return buffer.replace(OSC, '').replace(CSI, '').replace(/\r/g, '')
}

/**
 * The last `lines` visible lines of a shell's scrollback, for a strip preview.
 * Trailing blank lines are dropped so a fresh prompt does not pad the preview.
 */
export function previewTail(buffer: string, lines = 8): string {
  const all = plainText(buffer)
    .split('\n')
    .map((line) => line.replace(/\s+$/, ''))
  while (all.length > 0 && all[all.length - 1] === '') all.pop()
  return all.slice(-Math.max(1, lines)).join('\n')
}
