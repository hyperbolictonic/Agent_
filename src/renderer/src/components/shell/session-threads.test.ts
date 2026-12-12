import { describe, expect, it } from 'vitest'
import type { SessionSummary } from '../../../../shared/types'
import { buildSessionThreads, type SessionThreadNode } from './session-threads'

function session(id: string, parentID?: string, title = id): SessionSummary {
  return { id, botID: 'bot', title, createdAt: 0, updatedAt: 0, parentID }
}

/** Every id in a forest, depth-first, so duplicates are visible. */
function allIDs(nodes: SessionThreadNode[]): string[] {
  return nodes.flatMap((node) => [node.session.id, ...allIDs(node.children)])
}

describe('buildSessionThreads', () => {
  it('nests two children under their parent', () => {
    const sessions = [session('parent'), session('one', 'parent'), session('two', 'parent')]
    const tree = buildSessionThreads({
      sessions,
      ordered: sessions,
      filtering: false,
      expanded: {}
    })

    expect(tree.roots).toHaveLength(1)
    expect(tree.roots[0]?.session.id).toBe('parent')
    expect(tree.roots[0]?.children.map((node) => node.session.id)).toEqual(['one', 'two'])
    expect(tree.roots[0]?.children[0]?.depth).toBe(1)
    expect(tree.expanded.has('parent')).toBe(false)
  })

  it('shows a child whose parent is missing as a root', () => {
    const child = session('child', 'gone')
    const tree = buildSessionThreads({
      sessions: [child],
      ordered: [child],
      filtering: false,
      expanded: {}
    })

    expect(tree.roots).toHaveLength(1)
    expect(tree.roots[0]?.session.id).toBe('child')
    expect(tree.roots[0]?.depth).toBe(0)
  })

  it('renders a cycle once per session without hanging', () => {
    const sessions = [session('a', 'b'), session('b', 'a')]
    const tree = buildSessionThreads({
      sessions,
      ordered: sessions,
      filtering: false,
      expanded: {}
    })

    expect(tree.roots).toHaveLength(2)
    expect(allIDs(tree.roots).sort()).toEqual(['a', 'b'])
  })

  it('renders a duplicated id at most once', () => {
    const parent = session('parent')
    const tree = buildSessionThreads({
      sessions: [parent],
      ordered: [parent, parent],
      filtering: false,
      expanded: {}
    })

    expect(tree.roots).toHaveLength(1)
    expect(allIDs(tree.roots)).toEqual(['parent'])
  })

  it('keeps the ancestor chain of a filtered child, marked as context', () => {
    const sessions = [session('root'), session('mid', 'root'), session('leaf', 'mid')]
    const tree = buildSessionThreads({
      sessions,
      ordered: [sessions[2]!],
      filtering: true,
      expanded: {}
    })

    expect(tree.roots.map((node) => node.session.id)).toEqual(['root'])
    expect(tree.roots[0]?.context).toBe(true)
    expect(tree.roots[0]?.children[0]?.session.id).toBe('mid')
    expect(tree.roots[0]?.children[0]?.context).toBe(true)
    expect(tree.roots[0]?.children[0]?.children[0]?.session.id).toBe('leaf')
    expect(tree.roots[0]?.children[0]?.children[0]?.context).toBe(false)
    expect([...tree.expanded].sort()).toEqual(['mid', 'root'])
  })

  it('hides children that do not match when the parent does', () => {
    const sessions = [session('parent'), session('child', 'parent')]
    const tree = buildSessionThreads({
      sessions,
      ordered: [sessions[0]!],
      filtering: true,
      expanded: {}
    })

    expect(tree.roots[0]?.children).toEqual([])
    expect(tree.expanded.size).toBe(0)
  })

  it('counts only visible children while filtering', () => {
    const sessions = [
      session('parent'),
      session('one', 'parent'),
      session('two', 'parent'),
      session('three', 'parent')
    ]
    const tree = buildSessionThreads({
      sessions,
      ordered: [sessions[0]!, sessions[1]!],
      filtering: true,
      expanded: {}
    })

    expect(tree.roots[0]?.children.map((node) => node.session.id)).toEqual(['one'])
  })

  it('reports true depth past the visual indent cap', () => {
    const sessions = [
      session('a'),
      session('b', 'a'),
      session('c', 'b'),
      session('d', 'c'),
      session('e', 'd')
    ]
    const tree = buildSessionThreads({
      sessions,
      ordered: sessions,
      filtering: false,
      expanded: { a: true, b: true, c: true, d: true }
    })

    const deepest = tree.roots[0]?.children[0]?.children[0]?.children[0]?.children[0]
    expect(deepest?.session.id).toBe('e')
    expect(deepest?.depth).toBe(4)
  })

  it('restores the user choices after the filter clears', () => {
    const sessions = [session('parent'), session('child', 'parent')]
    const filtering = buildSessionThreads({
      sessions,
      ordered: [sessions[1]!],
      filtering: true,
      expanded: { parent: false }
    })
    const cleared = buildSessionThreads({
      sessions,
      ordered: sessions,
      filtering: false,
      expanded: { parent: false }
    })

    expect(filtering.expanded.has('parent')).toBe(false)
    expect(cleared.expanded.has('parent')).toBe(false)
    expect(cleared.roots.length).toBe(1)
  })
})
