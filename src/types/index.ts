export interface AppState {
  schemaVersion: 3
  birthDate: string
  lifeExpectancyYears: number
  categories: Category[]
  colorScheme: ColorScheme
  patternMode: boolean
  milestones: Milestone[]
  notes: ReflectionNote[]
  reminderEnabled: boolean
}

export interface DerivedMetrics {
  totalWeeks: number
  weeksLived: number
  weeksRemaining: number
  percentLived: number
  todayWeekIndex: number
  gridRows: number
  gridCols: 52
}

export interface Category {
  id: string
  name: string
  color: string
  pastPercent: number
  futurePercent: number
}

export type ColorScheme = 'obsidian' | 'paper' | 'midnight'

export interface Milestone {
  id: string
  date: string
  label: string
  type: 'memory' | 'decision' | 'goal'
}

export interface ReflectionNote {
  weekIndex: number
  text: string
}

export interface AppInputState {
  birthDate: string
  lifeExpectancyYears: number
  categories: Category[]
  colorScheme: ColorScheme
}
