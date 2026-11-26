import { describe, expect, it } from 'vitest'
import { appConfig } from '../../../shared/config'
import { ModuleRegistry, isModuleEnabled } from './registry'
import type { ModuleDefinition, PluginDefinition } from './types'

function definition(id: string, overrides: Partial<ModuleDefinition> = {}): ModuleDefinition {
  return {
    id,
    version: '0.1.0',
    icon: (() => null) as unknown as ModuleDefinition['icon'],
    nameKey: 'module.sessions.name',
    summaryKey: 'module.sessions.summary',
    defaultEnabled: true,
    ...overrides
  }
}

function plugin(id: string, modules: ModuleDefinition[]): PluginDefinition {
  return { id, apiVersion: 1, modules }
}

describe('ModuleRegistry', () => {
  it('registers and lists modules', () => {
    const registry = new ModuleRegistry()
    registry.register(plugin('core', [definition('one'), definition('two')]))
    expect(registry.all().map((module) => module.id)).toEqual(['one', 'two'])
    expect(registry.find('one')?.id).toBe('one')
    expect(registry.find('missing')).toBeUndefined()
  })

  it('rejects a module id already owned by another plugin', () => {
    const registry = new ModuleRegistry()
    registry.register(plugin('core', [definition('shared')]))
    expect(() => registry.register(plugin('vendor', [definition('shared')]))).toThrow(
      'duplicate module id "shared" from plugin "vendor"'
    )
  })

  it('replaces a plugin on re-registration, so hot reload is clean', () => {
    const registry = new ModuleRegistry()
    registry.register(plugin('core', [definition('old')]))
    registry.register(plugin('core', [definition('new')]))
    expect(registry.all().map((module) => module.id)).toEqual(['new'])
  })

  it('rejects an unsupported api version', () => {
    const registry = new ModuleRegistry()
    const bad = { ...plugin('core', []), apiVersion: 2 as unknown as 1 }
    expect(() => registry.register(bad)).toThrow('unsupported apiVersion 2')
  })
})

describe('isModuleEnabled', () => {
  it('keeps required modules on regardless of overrides', () => {
    expect(isModuleEnabled(definition('core', { required: true }), { core: false })).toBe(true)
  })

  it('prefers the user override', () => {
    expect(isModuleEnabled(definition('optional'), { optional: false })).toBe(false)
    expect(
      isModuleEnabled(definition('optional', { defaultEnabled: false }), { optional: true })
    ).toBe(true)
  })

  it('reads the build config above the registry default', () => {
    appConfig.modules['test.build'] = false
    expect(isModuleEnabled(definition('test.build'), {})).toBe(false)
    delete appConfig.modules['test.build']
  })

  it('falls back to the module default', () => {
    expect(isModuleEnabled(definition('test.default', { defaultEnabled: false }), {})).toBe(false)
    expect(isModuleEnabled(definition('test.default'), {})).toBe(true)
  })
})
