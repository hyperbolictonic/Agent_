#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const BANNED = ['south', 'park', 'ghibli', 'tintin', 'moebius', 'seedream', 'bone']

const args = process.argv.slice(2)
if (args.length === 0) {
  console.error(
    'Usage: node scripts/agent-icons/import-pack.mjs <pack.zip> --id paper --name Paper --color "#f5f0e6"'
  )
  process.exit(1)
}

const zip = resolve(args.shift())
const flags = {}
for (let index = 0; index < args.length; index += 2) {
  flags[args[index].replace(/^--/, '')] = args[index + 1]
}

const id = String(flags.id ?? '')
const name = String(flags.name ?? '')
const color = String(flags.color ?? '')

if (!/^[a-z][a-z0-9-]*$/.test(id)) {
  console.error(`Invalid pack id "${id}". Use lowercase letters, numbers, and dashes.`)
  process.exit(1)
}
if (!name.trim()) {
  console.error('Missing --name.')
  process.exit(1)
}
if (!/^#[0-9a-fA-F]{6}$/.test(color)) {
  console.error('Missing or invalid --color (expected #rrggbb).')
  process.exit(1)
}
const tokens = `${id} ${name}`.toLowerCase()
const banned = BANNED.find((token) => tokens.includes(token))
if (banned) {
  console.error(`Refusing pack id/name containing "${banned}". Use a neutral style name.`)
  process.exit(1)
}
if (!existsSync(zip)) {
  console.error(`Zip not found: ${zip}`)
  process.exit(1)
}

const projectRoot = resolve(process.cwd())
const publicRoot = join(projectRoot, 'src/renderer/public/agent-icons')
const packsRoot = join(projectRoot, 'src/renderer/src/assets/agent-icons')
const packsFile = join(packsRoot, 'packs.json')
const target = join(publicRoot, id)
const work = mkdtempSync(join(tmpdir(), 'agent-pack-'))

try {
  execFileSync('tar', ['-xf', zip, '-C', work], { stdio: 'inherit' })
  const packRoot = readdirSync(work, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(work, entry.name))
    .find((folder) => existsSync(join(folder, 'roles.json')))

  if (!packRoot) {
    throw new Error('roles.json not found in the archive.')
  }

  const roles = JSON.parse(readFileSync(join(packRoot, 'roles.json'), 'utf8'))
  if (!Array.isArray(roles) || roles.length === 0) {
    throw new Error('roles.json must be a non-empty array.')
  }
  for (const role of roles) {
    if (typeof role !== 'string' || !/^[a-z0-9-]+$/.test(role)) {
      throw new Error(`Invalid role slug: ${String(role)}`)
    }
  }

  rmSync(target, { recursive: true, force: true })
  mkdirSync(target, { recursive: true })
  let bytes = 0
  for (const role of roles) {
    const source = join(packRoot, 'webp/128', `${role}.webp`)
    if (!existsSync(source)) {
      throw new Error(`Missing webp/128/${role}.webp`)
    }
    bytes += statSync(source).size
    copyFileSync(source, join(target, `${role}.webp`))
  }

  const packs = existsSync(packsFile) ? JSON.parse(readFileSync(packsFile, 'utf8')) : []
  const entry = { id, name: name.trim(), defaultColor: color, roles }
  const index = packs.findIndex((pack) => pack.id === id)
  if (index >= 0) {
    packs[index] = entry
  } else {
    packs.push(entry)
  }
  mkdirSync(packsRoot, { recursive: true })
  writeFileSync(packsFile, `${JSON.stringify(packs, null, 2)}\n`, 'utf8')

  console.log(`Imported ${id} (${name}): ${roles.length} roles, ${(bytes / 1024).toFixed(1)} KB`)
} finally {
  rmSync(work, { recursive: true, force: true })
}
