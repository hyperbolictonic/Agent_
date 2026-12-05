import { describe, expect, it } from 'vitest'
import { SEED_CATEGORIES, isKnownCategory, normaliseTag, normaliseTags } from './taxonomy'

describe('normaliseTag', () => {
  it('trims, lowercases and kebab-cases separators', () => {
    expect(normaliseTag('  Image Files ')).toBe('image-file')
    expect(normaliseTag('image__files')).toBe('image-file')
    expect(normaliseTag('--Resize--')).toBe('resize')
  })

  it('folds simple plurals', () => {
    expect(normaliseTag('images')).toBe('image')
    expect(normaliseTag('videos')).toBe('video')
    expect(normaliseTag('tags')).toBe('tag')
    expect(normaliseTag('pngs')).toBe('png')
  })

  it('leaves words that only look plural alone', () => {
    expect(normaliseTag('class')).toBe('class')
    expect(normaliseTag('status')).toBe('status')
    expect(normaliseTag('analysis')).toBe('analysis')
    expect(normaliseTag('process')).toBe('process')
    expect(normaliseTag('news')).toBe('news')
  })

  it('applies the alias map', () => {
    expect(normaliseTag('img')).toBe('image')
    expect(normaliseTag('picture')).toBe('image')
    expect(normaliseTag('PICTURES')).toBe('image')
    expect(normaliseTag('photos')).toBe('image')
    expect(normaliseTag('pdf')).toBe('pdf')
  })

  it('drops empty tags', () => {
    expect(normaliseTag('')).toBe('')
    expect(normaliseTag('   ')).toBe('')
    expect(normaliseTag('---')).toBe('')
  })
})

describe('normaliseTags', () => {
  it('normalises, drops empties and dedupes while keeping order', () => {
    expect(normaliseTags(['Images', 'image', 'img', '', ' photos ', 'png', 'png'])).toEqual([
      'image',
      'png'
    ])
  })
})

describe('SEED_CATEGORIES', () => {
  it('seeds every category from the design with unique ids and labels', () => {
    const ids = SEED_CATEGORIES.map((category) => category.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toEqual(
      expect.arrayContaining([
        'image/transform',
        'image/analyze',
        'media/convert',
        'web/fetch',
        'web/extract',
        'files/convert',
        'files/inspect',
        'data/parse',
        'data/format',
        'text/transform',
        'system/info',
        'net/diagnostics'
      ])
    )
    expect(SEED_CATEGORIES.every((category) => category.label.trim().length > 0)).toBe(true)
  })
})

describe('isKnownCategory', () => {
  it('accepts seeded categories and rejects invented ones', () => {
    expect(isKnownCategory('image/transform')).toBe(true)
    expect(isKnownCategory('image')).toBe(false)
    expect(isKnownCategory('misc')).toBe(false)
  })
})
