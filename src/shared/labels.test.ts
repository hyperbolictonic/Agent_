import { describe, expect, it } from 'vitest'
import { appConfig } from './config'
import { label } from './labels'

describe('label', () => {
  it('reads the build label table', () => {
    expect(label('app.name')).toBe(appConfig.labels['app.name'])
    expect(label('module.sessions.name')).toBe('Sessions')
  })

  it('interpolates named values', () => {
    expect(label('modules.toggle', { name: 'Browser' })).toBe('Toggle Browser')
    expect(label('modules.version', { version: '0.1.0' })).toBe('Version 0.1.0')
  })

  it('leaves unknown placeholders intact', () => {
    expect(label('modules.toggle')).toBe('Toggle {name}')
  })
})
