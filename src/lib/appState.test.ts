import { describe, expect, it } from 'vitest'
import { DEFAULT_CATEGORIES } from './defaults'
import { getCategoryTotals, hasValidCategoryTotals, normalizeAppState } from './appState'

describe('app state normalization', () => {
  it('migrates legacy core state with default categories and settings', () => {
    const state = normalizeAppState({
      birthDate: '1991-04-10',
      lifeExpectancyYears: 91,
    })

    expect(state?.schemaVersion).toBe(3)
    expect(state?.categories).toEqual(DEFAULT_CATEGORIES)
    expect(state?.colorScheme).toBe('obsidian')
    expect(state?.patternMode).toBe(true)
  })

  it('rejects unknown schema versions', () => {
    expect(normalizeAppState({ schemaVersion: 42 })).toBeNull()
  })
})

describe('category totals', () => {
  it('validates past and future totals independently', () => {
    expect(getCategoryTotals(DEFAULT_CATEGORIES)).toEqual({ past: 100, future: 100 })
    expect(hasValidCategoryTotals(DEFAULT_CATEGORIES)).toBe(true)
    expect(hasValidCategoryTotals([{ ...DEFAULT_CATEGORIES[0], pastPercent: 99, futurePercent: 100 }])).toBe(false)
  })
})
