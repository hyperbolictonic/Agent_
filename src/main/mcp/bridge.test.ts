import { describe, expect, it } from 'vitest'
import type { McpServerConfig } from '../../shared/mcp'
import { enabledMcpRows } from './bridge'

const servers: McpServerConfig[] = [
  {
    name: 'files',
    title: 'Files',
    transport: 'local',
    command: 'files-mcp',
    enabled: true
  },
  {
    name: 'docs',
    transport: 'remote',
    url: 'https://docs.example/mcp',
    enabled: false
  },
  {
    name: 'search',
    transport: 'remote',
    url: 'https://search.example/mcp',
    enabled: true
  }
]

describe('enabledMcpRows', () => {
  it('returns only enabled servers, in list order', () => {
    expect(enabledMcpRows(servers)).toEqual([
      { name: 'files', title: 'Files', transport: 'local' },
      { name: 'search', transport: 'remote' }
    ])
  })

  it('carries a title when present and omits the key when absent', () => {
    const [, search] = enabledMcpRows(servers)
    expect(search.title).toBeUndefined()
    expect('title' in search).toBe(false)
  })

  it('returns no rows when nothing is enabled', () => {
    expect(enabledMcpRows([{ ...servers[1] }])).toEqual([])
    expect(enabledMcpRows([])).toEqual([])
  })
})
