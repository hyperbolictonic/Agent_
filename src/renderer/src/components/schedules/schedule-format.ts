/** "$0.0042" below one cent, "$0.12" from there up, so small spend never reads as zero. */
export function formatCost(cost: number): string {
  if (cost > 0 && cost < 0.01) {
    const precise = cost.toPrecision(2)
    const text = precise.includes('e')
      ? cost.toFixed(6).replace(/0+$/, '')
      : precise.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
    return `$${text}`
  }
  return `$${cost.toFixed(2)}`
}

/** "340", "1.2k", "45k", "2.3m" — compact token counts. */
export function formatTokens(count: number): string {
  const compact = (value: number): string => {
    const rounded = value >= 100 ? Math.round(value) : Math.round(value * 10) / 10
    return String(rounded).replace(/\.0$/, '')
  }
  if (count >= 1_000_000) return `${compact(count / 1_000_000)}m`
  if (count >= 1_000) return `${compact(count / 1_000)}k`
  return String(count)
}
