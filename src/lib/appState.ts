import type { AppState, Category, ColorScheme, Milestone, ReflectionNote } from '../types'
import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_APP_STATE,
  DEFAULT_CATEGORIES,
  LIFE_EXPECTANCY_MAX,
  LIFE_EXPECTANCY_MIN,
} from './defaults'

const COLOR_RE = /^#[0-9a-fA-F]{6}$/
const SCHEMES: ColorScheme[] = ['obsidian', 'paper', 'midnight']

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object'
}

export function getCategoryTotals(categories: Category[]): { past: number; future: number } {
  return categories.reduce(
    (totals, category) => ({
      past: totals.past + category.pastPercent,
      future: totals.future + category.futurePercent,
    }),
    { past: 0, future: 0 },
  )
}

export function hasValidCategoryTotals(categories: Category[]): boolean {
  const totals = getCategoryTotals(categories)
  return totals.past === 100 && totals.future === 100
}

function sanitizeMilestones(value: unknown): Milestone[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item, index): Milestone[] => {
    if (!isRecord(item)) return []
    if (typeof item.date !== 'string' || typeof item.label !== 'string') return []
    const type = item.type === 'decision' || item.type === 'goal' ? item.type : 'memory'
    return [{
      id: typeof item.id === 'string' && item.id ? item.id : `milestone-${index + 1}`,
      date: item.date,
      label: item.label.slice(0, 64),
      type,
    }]
  })
}

function sanitizeNotes(value: unknown): ReflectionNote[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item): ReflectionNote[] => {
    if (!isRecord(item)) return []
    if (typeof item.weekIndex !== 'number' || !Number.isInteger(item.weekIndex)) return []
    if (typeof item.text !== 'string' || item.text.trim() === '') return []
    return [{ weekIndex: Math.max(0, item.weekIndex), text: item.text.slice(0, 280) }]
  })
}

export function sanitizeCategories(value: unknown): Category[] | null {
  if (!Array.isArray(value) || value.length === 0) return null

  const categories = value.map((item, index): Category | null => {
    if (!isRecord(item)) return null
    const id = typeof item.id === 'string' && item.id.trim()
      ? item.id.trim()
      : `category-${index + 1}`
    const name = typeof item.name === 'string' && item.name.trim()
      ? item.name.trim().slice(0, 24)
      : `Category ${index + 1}`
    const color = typeof item.color === 'string' && COLOR_RE.test(item.color)
      ? item.color
      : DEFAULT_CATEGORIES[index % DEFAULT_CATEGORIES.length].color
    const pastPercent = typeof item.pastPercent === 'number' && Number.isFinite(item.pastPercent)
      ? Math.round(clamp(item.pastPercent, 0, 100))
      : 0
    const futurePercent = typeof item.futurePercent === 'number' && Number.isFinite(item.futurePercent)
      ? Math.round(clamp(item.futurePercent, 0, 100))
      : 0

    return { id, name, color, pastPercent, futurePercent }
  })

  if (categories.some((item) => item === null)) return null
  return categories as Category[]
}

export function normalizeAppState(raw: unknown): AppState | null {
  if (!isRecord(raw)) return null

  const schemaVersion = raw.schemaVersion
  const isLegacy = schemaVersion === undefined || schemaVersion === 2
  if (!isLegacy && schemaVersion !== CURRENT_SCHEMA_VERSION) return null

  if (typeof raw.birthDate !== 'string') return null
  if (typeof raw.lifeExpectancyYears !== 'number' || Number.isNaN(raw.lifeExpectancyYears)) return null

  const categories = sanitizeCategories(raw.categories) ?? DEFAULT_CATEGORIES
  const colorScheme = SCHEMES.includes(raw.colorScheme as ColorScheme)
    ? raw.colorScheme as ColorScheme
    : DEFAULT_APP_STATE.colorScheme
  const patternMode = typeof raw.patternMode === 'boolean'
    ? raw.patternMode
    : DEFAULT_APP_STATE.patternMode

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    birthDate: raw.birthDate,
    lifeExpectancyYears: clamp(
      raw.lifeExpectancyYears,
      LIFE_EXPECTANCY_MIN,
      LIFE_EXPECTANCY_MAX,
    ),
    categories,
    colorScheme,
    patternMode,
    milestones: sanitizeMilestones(raw.milestones),
    notes: sanitizeNotes(raw.notes),
    reminderEnabled: typeof raw.reminderEnabled === 'boolean' ? raw.reminderEnabled : false,
  }
}

export function toPersistedState(state: Omit<AppState, 'schemaVersion'>): AppState {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    birthDate: state.birthDate,
    lifeExpectancyYears: state.lifeExpectancyYears,
    categories: state.categories,
    colorScheme: state.colorScheme,
    patternMode: state.patternMode,
    milestones: state.milestones,
    notes: state.notes,
    reminderEnabled: state.reminderEnabled,
  }
}

export function toShareableState(state: AppState): AppState {
  return {
    ...state,
    notes: [],
  }
}
