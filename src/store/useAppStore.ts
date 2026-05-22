import { create } from 'zustand'
import { DEFAULT_APP_STATE } from '../lib/defaults'
import type { AppState, Category, ColorScheme, Milestone, ReflectionNote } from '../types'

export type AppStep = 'input' | 'visualization'

interface AppStore extends AppState {
  birthDate: string
  lifeExpectancyYears: number
  step: AppStep
  setBirthDate: (birthDate: string) => void
  setLifeExpectancyYears: (years: number) => void
  setCategories: (categories: Category[]) => void
  updateCategory: (id: string, patch: Partial<Category>) => void
  setColorScheme: (colorScheme: ColorScheme) => void
  setPatternMode: (patternMode: boolean) => void
  setMilestones: (milestones: Milestone[]) => void
  setNotes: (notes: ReflectionNote[]) => void
  setReminderEnabled: (reminderEnabled: boolean) => void
  hydrate: (state: AppState) => void
  setStep: (step: AppStep) => void
  reset: () => void
}

const initialState = {
  ...DEFAULT_APP_STATE,
  step: 'input' as AppStep,
}

export const useAppStore = create<AppStore>((set) => ({
  ...initialState,
  setBirthDate: (birthDate) => set({ birthDate }),
  setLifeExpectancyYears: (lifeExpectancyYears) => set({ lifeExpectancyYears }),
  setCategories: (categories) => set({ categories }),
  updateCategory: (id, patch) => set((state) => ({
    categories: state.categories.map((category) =>
      category.id === id ? { ...category, ...patch } : category,
    ),
  })),
  setColorScheme: (colorScheme) => set({ colorScheme }),
  setPatternMode: (patternMode) => set({ patternMode }),
  setMilestones: (milestones) => set({ milestones }),
  setNotes: (notes) => set({ notes }),
  setReminderEnabled: (reminderEnabled) => set({ reminderEnabled }),
  hydrate: (state) => set({ ...state }),
  setStep: (step) => set({ step }),
  reset: () => set({ ...initialState }),
}))
