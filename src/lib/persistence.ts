import type { AppState } from '../types'
import { normalizeAppState } from './appState'

export const STORAGE_KEY = 'memento-mori-state'

export function saveStateToStorage(state: AppState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export function loadStateFromStorage(): AppState | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    return normalizeAppState(JSON.parse(raw))
  } catch {
    return null
  }
}

export function clearStoredState(): void {
  localStorage.removeItem(STORAGE_KEY)
}
