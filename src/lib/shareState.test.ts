import { describe, expect, it } from 'vitest'
import { encodeStateToHash, decodeStateFromHash } from './shareState'
import type { AppState } from '../types'
import { DEFAULT_CATEGORIES } from './defaults'

const sampleState: AppState = {
  schemaVersion: 3,
  birthDate: '1990-01-01',
  lifeExpectancyYears: 80,
  categories: DEFAULT_CATEGORIES,
  colorScheme: 'obsidian',
  patternMode: true,
  milestones: [],
  notes: [],
  reminderEnabled: false,
}

describe('shareState', () => {
  it('encodes and decodes a stable payload', () => {
    const hash = encodeStateToHash(sampleState)
    const decoded = decodeStateFromHash(hash)

    expect(decoded).not.toBeNull()
    expect(decoded?.birthDate).toBe(sampleState.birthDate)
    expect(decoded?.lifeExpectancyYears).toBe(sampleState.lifeExpectancyYears)
    expect(decoded?.categories).toHaveLength(5)
    expect(decoded?.colorScheme).toBe('obsidian')
  })

  it('excludes private notes from shared payloads', () => {
    const decoded = decodeStateFromHash(encodeStateToHash({
      ...sampleState,
      notes: [{ weekIndex: 42, text: 'private' }],
    }))

    expect(decoded?.notes).toEqual([])
  })

  it('returns null for invalid hash', () => {
    const decoded = decodeStateFromHash('not-valid')
    expect(decoded).toBeNull()
  })

  it('returns null for unknown schema payloads', () => {
    const payload = btoa(JSON.stringify({ ...sampleState, schemaVersion: 99 }))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '')

    expect(decodeStateFromHash(`v3.${payload}`)).toBeNull()
  })
})
