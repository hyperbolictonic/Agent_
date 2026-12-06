/**
 * Unit tests for the UI contract gate: modal detection, the six chrome rules,
 * tag parsing and the `--list` inventory. Fixtures are in-memory sources, so
 * no temp tree is needed.
 */

import { describe, expect, it } from 'vitest'

import {
  CHROME_ROLES,
  checkChrome,
  checkShellSource,
  chromeCounts,
  detectModals,
  formatList,
  nestedSurfaceIssues,
  parseChromeTags,
  readModal
} from './check-ui-contract.mjs'

const FILE = 'src/renderer/src/components/demo/foo-dialog.tsx'

/** Issues for one in-memory modal fixture. */
function issuesFor(source, file = FILE) {
  return checkChrome(detectModals([{ file, source }]))
}

const rawDialog = `import { DialogContent } from '@/components/ui/dialog'

/** A demo dialog. */
export function FooDialog() {
  return <DialogContent />
}
`

describe('parseChromeTags', () => {
  it('reads the role, the optional summary and the line', () => {
    const source = ['/**', ' * A demo.', ' * @chrome form - Create one agent', ' */'].join('\n')
    expect(parseChromeTags(source)).toEqual([
      { role: 'form', summary: 'Create one agent', line: 3 }
    ])
  })

  it('keeps a tag with no summary as an empty summary', () => {
    expect(parseChromeTags('/**\n * @chrome detail\n */')).toEqual([
      { role: 'detail', summary: '', line: 2 }
    ])
  })

  it('records a malformed tag so the role rule can report it', () => {
    expect(parseChromeTags('/**\n * @chrome\n */')[0]).toMatchObject({ role: null, line: 2 })
  })
})

describe('modal detection', () => {
  it('sees a raw DialogContent render', () => {
    expect(readModal(FILE, rawDialog)).toMatchObject({ name: 'FooDialog', line: 4, rawLine: 5 })
  })

  it('sees a shell wrapper import on a dialog export', () => {
    const source = `import { CreateDialog } from '@/components/common'

/** A demo dialog. */
export function FooDialog() {
  return <CreateDialog open={false} onOpenChange={() => {}} />
}
`
    expect(readModal(FILE, source)).toMatchObject({ shells: ['CreateDialog'], rawLine: null })
  })

  it('exempts a page that only hosts a confirm shell', () => {
    const page = `import { ConfirmDialog } from '@/components/settings/confirm-dialog'

/** A page with a delete confirm. */
export function SchedulesManager() {
  return <ConfirmDialog open={false} onOpenChange={() => {}} />
}
`
    const file = 'src/renderer/src/components/schedules/schedules-manager.tsx'
    expect(readModal(file, page)).toBeNull()
    expect(issuesFor(page, file)).toEqual([])
  })

  it('ignores files that are neither a shell consumer nor a primitive', () => {
    expect(readModal(FILE, 'export function FooDialog() { return null }\n')).toBeNull()
  })

  it('exempts the shells and the shadcn primitives', () => {
    const file = 'src/renderer/src/components/ui/dialog.tsx'
    expect(readModal(file, rawDialog)).toBeNull()
    expect(readModal('src/renderer/src/components/common/create-dialog.tsx', rawDialog)).toBeNull()
    expect(
      readModal('src/renderer/src/components/settings/confirm-dialog.tsx', rawDialog)
    ).toBeNull()
  })
})

describe('checkChrome', () => {
  it('fails a modal with no tag at its export line', () => {
    expect(issuesFor(rawDialog)).toEqual([
      `${FILE}:4  FooDialog - no @chrome role; add \`@chrome <role> - <summary>\` beside @surface.`
    ])
  })

  it('fails an untagged *Dialog export that imports a wrapper', () => {
    const source = `import { ConfirmDialog } from '@/components/settings/confirm-dialog'

/** A confirm. */
export function FooDialog() {
  return <ConfirmDialog open={false} onOpenChange={() => {}} />
}
`
    // Non-dialog file name, so the export name is what makes it a modal.
    const file = 'src/renderer/src/components/demo/host.tsx'
    expect(issuesFor(source, file)[0]).toContain('no @chrome role')
  })

  it('fails a form that does not import CreateDialog', () => {
    const source = rawDialog.replace('A demo dialog.', '@chrome form - Edit one thing')
    expect(issuesFor(source).some((issue) => issue.includes('does not import CreateDialog'))).toBe(
      true
    )
  })

  it('fails a confirm with raw content and no ConfirmDialog', () => {
    const source = rawDialog.replace('A demo dialog.', '@chrome confirm - Delete one thing')
    expect(issuesFor(source).some((issue) => issue.includes('does not import ConfirmDialog'))).toBe(
      true
    )
  })

  it('fails custom without a reason', () => {
    const source = rawDialog.replace('A demo dialog.', '@chrome custom')
    expect(issuesFor(source).some((issue) => issue.includes('@chrome custom needs a reason'))).toBe(
      true
    )
  })

  it('fails detail that uses a wrapper shell', () => {
    const source = `import { CreateDialog } from '@/components/common'

/**
 * A demo dialog.
 * @chrome detail - Inspect one agent
 */
export function FooDialog() {
  return <CreateDialog open={false} onOpenChange={() => {}} />
}
`
    expect(
      issuesFor(source).some((issue) => issue.includes('must render <DialogContent> directly'))
    ).toBe(true)
  })

  it('fails a shell import plus a hand-rolled DialogContent', () => {
    const source = `import { CreateDialog } from '@/components/common'

/**
 * A demo dialog.
 * @chrome form - Create one agent
 */
export function FooDialog() {
  return <DialogContent />
}
`
    expect(issuesFor(source).some((issue) => issue.includes('also renders <DialogContent>'))).toBe(
      true
    )
  })

  it('passes a form that uses the CreateDialog shell', () => {
    const source = `import { CreateDialog } from '@/components/common'

/**
 * A demo dialog.
 * @chrome form - Create one agent
 */
export function FooDialog() {
  return <CreateDialog open={false} onOpenChange={() => {}} />
}
`
    expect(issuesFor(source)).toEqual([])
  })

  it('passes a detail that renders the primitive with no wrapper', () => {
    const source = rawDialog.replace('A demo dialog.', '@chrome detail - Inspect one agent')
    expect(issuesFor(source)).toEqual([])
  })

  it('rejects an unknown role and more than one tag', () => {
    const unknown = rawDialog.replace('A demo dialog.', '@chrome card - Not a role')
    expect(issuesFor(unknown)[0]).toContain('is not one of confirm, form, detail, review, custom.')

    const twice = rawDialog.replace('A demo dialog.', '@chrome detail - One\n * @chrome form - Two')
    expect(issuesFor(twice)[0]).toContain('declares 2 @chrome tags')
  })
})

describe('--list inventory', () => {
  const form = `import { CreateDialog } from '@/components/common'

/**
 * A demo dialog.
 * @chrome form - Create one agent
 */
export function FooDialog() {
  return <CreateDialog open={false} onOpenChange={() => {}} />
}
`
  const custom = rawDialog
    .replace('A demo dialog.', '@chrome custom - Split-pane review shell')
    .replace('FooDialog', 'BarDialog')
  const page = `import { ConfirmDialog } from '@/components/settings/confirm-dialog'

/** A page with a delete confirm. */
export function SchedulesManager() {
  return <ConfirmDialog open={false} onOpenChange={() => {}} />
}
`

  it('counts every role plus untagged, and shows custom reasons', () => {
    const records = detectModals([
      { file: 'src/renderer/src/components/demo/foo-dialog.tsx', source: form },
      { file: 'src/renderer/src/components/demo/bar-dialog.tsx', source: custom },
      { file: 'src/renderer/src/components/demo/baz-dialog.tsx', source: rawDialog },
      { file: 'src/renderer/src/components/schedules/schedules-manager.tsx', source: page }
    ])
    expect(records).toHaveLength(3)
    expect(chromeCounts(records)).toEqual({
      confirm: 0,
      form: 1,
      detail: 0,
      review: 0,
      custom: 1,
      untagged: 1
    })

    const output = formatList(records, 'src/renderer/src/components')
    expect(output).toContain('3 modal(s) under src/renderer/src/components')
    expect(output).toContain('form (1)')
    expect(output).toContain('custom (1)')
    expect(output).toContain('untagged (1)')
    expect(output).toContain('BarDialog - Split-pane review shell')
    expect(CHROME_ROLES).toEqual(['confirm', 'form', 'detail', 'review', 'custom'])
  })
})

describe('checkShellSource', () => {
  it('passes a shell with a fixed header, fixed footer and one scrolling body', () => {
    const source = '<DialogHeader /><div className="overflow-y-auto" /><DialogFooter />'
    expect(checkShellSource('form', source)).toEqual([])
  })

  it('names every missing shell marker', () => {
    const issues = checkShellSource('form', '<div />')
    expect(issues).toHaveLength(3)
    expect(issues.join(' ')).toContain('fixed header')
    expect(issues.join(' ')).toContain('fixed footer')
    expect(issues.join(' ')).toContain('scrolling body')
  })
})

describe('nestedSurfaceIssues', () => {
  it('flags a bordered surface inside another bordered surface', () => {
    const source = [
      '<div className="rounded-lg border border-border p-3">',
      '  <div className="rounded-lg border border-border p-2" />',
      '</div>'
    ].join('\n')
    expect(nestedSurfaceIssues(source, 'demo.tsx')).toHaveLength(1)
  })

  it('allows a code block and sibling surfaces', () => {
    const code = [
      '<div className="rounded-lg border border-border p-3">',
      '  <pre className="rounded-md border border-border/60 font-mono" />',
      '</div>'
    ].join('\n')
    const siblings = [
      '<div className="rounded-lg border border-border p-3" />',
      '<div className="rounded-lg border border-border p-3" />'
    ].join('\n')
    expect(nestedSurfaceIssues(code, 'demo.tsx')).toEqual([])
    expect(nestedSurfaceIssues(siblings, 'demo.tsx')).toEqual([])
  })
})
