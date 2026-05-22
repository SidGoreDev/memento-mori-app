import { beforeEach, describe, expect, it } from 'vitest'
import { clearStoredState, loadStateFromStorage, saveStateToStorage } from './persistence'
import type { AppState } from '../types'
import { DEFAULT_CATEGORIES } from './defaults'

const sampleState: AppState = {
  schemaVersion: 3,
  birthDate: '1988-05-11',
  lifeExpectancyYears: 86,
  categories: DEFAULT_CATEGORIES,
  colorScheme: 'obsidian',
  patternMode: true,
  milestones: [],
  notes: [],
  reminderEnabled: false,
}

describe('storage persistence', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('saves and loads state', () => {
    saveStateToStorage(sampleState)
    const loaded = loadStateFromStorage()
    expect(loaded).toEqual(sampleState)
  })

  it('clears stored state', () => {
    saveStateToStorage(sampleState)
    clearStoredState()
    expect(loadStateFromStorage()).toBeNull()
  })

  it('ignores corrupted stored JSON', () => {
    localStorage.setItem('memento-mori-state', '{nope')
    expect(loadStateFromStorage()).toBeNull()
  })

  it('ignores unknown schema versions', () => {
    localStorage.setItem('memento-mori-state', JSON.stringify({ ...sampleState, schemaVersion: 999 }))
    expect(loadStateFromStorage()).toBeNull()
  })
})
