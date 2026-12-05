/**
 * The controlled category vocabulary the Toolbox seeds.
 *
 * One category per tool, path-shaped so the UI can group and filter without
 * renaming. This lives in `shared` because both the main-process taxonomy and
 * the renderer's category picker read the same list.
 */
export const SEED_CATEGORIES: readonly { id: string; label: string }[] = [
  { id: 'image/transform', label: 'Image transform' },
  { id: 'image/analyze', label: 'Image analyze' },
  { id: 'media/convert', label: 'Media convert' },
  { id: 'web/fetch', label: 'Web fetch' },
  { id: 'web/extract', label: 'Web extract' },
  { id: 'files/convert', label: 'Files convert' },
  { id: 'files/inspect', label: 'Files inspect' },
  { id: 'data/parse', label: 'Data parse' },
  { id: 'data/format', label: 'Data format' },
  { id: 'text/transform', label: 'Text transform' },
  { id: 'system/info', label: 'System info' },
  { id: 'net/diagnostics', label: 'Network diagnostics' }
]

/** Whether a category id is part of the seeded vocabulary. */
export function isKnownCategory(id: string): boolean {
  return SEED_CATEGORIES.some((category) => category.id === id)
}
