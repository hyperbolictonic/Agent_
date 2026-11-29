import { randomUUID } from 'node:crypto'
import type { CreateRoleInput } from '../../shared/role-contracts'
import { buildDefaultRoles, DEFAULT_ROLE_TOOLS } from '../../shared/roles'
import type { AgentRole, ToolPermission } from '../../shared/types'
import { JsonStore } from '../storage/json-store'

/** A partial update to a role. */
export interface RolePatch {
  name?: string
  summary?: string
  iconRole?: string
  instructions?: string
  toolPolicy?: Record<string, ToolPermission>
}

/** Store the role library, seeding the shipped roles on first read. */
export class RoleRegistry {
  private readonly store: JsonStore<AgentRole[]>

  constructor(file: string) {
    this.store = new JsonStore(file, () => buildDefaultRoles())
  }

  async list(): Promise<AgentRole[]> {
    const roles = await this.store.read()
    if (roles.length === 0) {
      const seeded = buildDefaultRoles()
      await this.store.write(seeded)
      return seeded
    }
    return roles
  }

  /** One role by id, or undefined when it no longer exists. */
  async get(id: string): Promise<AgentRole | undefined> {
    return (await this.list()).find((role) => role.id === id)
  }

  async create(input: CreateRoleInput): Promise<AgentRole> {
    const roles = await this.list()
    const role: AgentRole = {
      id: randomUUID(),
      name: input.name.trim(),
      summary: input.summary?.trim() ?? '',
      iconRole: input.iconRole,
      instructions: input.instructions ?? '',
      toolPolicy: { ...DEFAULT_ROLE_TOOLS, ...input.toolPolicy },
      skillIDs: [],
      builtin: false
    }
    await this.store.write([...roles, role])
    return role
  }

  async update(id: string, patch: RolePatch): Promise<AgentRole> {
    const roles = await this.list()
    const index = roles.findIndex((role) => role.id === id)
    if (index === -1) throw new Error('Role not found')

    const current = roles[index]
    const next: AgentRole = {
      ...current,
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.summary !== undefined ? { summary: patch.summary } : {}),
      ...(patch.iconRole !== undefined ? { iconRole: patch.iconRole } : {}),
      ...(patch.instructions !== undefined ? { instructions: patch.instructions } : {}),
      ...(patch.toolPolicy ? { toolPolicy: { ...current.toolPolicy, ...patch.toolPolicy } } : {})
    }

    const updated = [...roles]
    updated[index] = next
    await this.store.write(updated)
    return next
  }

  async remove(id: string): Promise<AgentRole[]> {
    const roles = await this.list()
    const role = roles.find((item) => item.id === id)
    if (!role) throw new Error('Role not found')
    if (role.builtin) throw new Error('Built-in roles cannot be deleted')
    const next = roles.filter((item) => item.id !== id)
    await this.store.write(next)
    return next
  }
}
