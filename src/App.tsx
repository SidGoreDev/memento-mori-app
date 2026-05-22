import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ROSE_RULE, SKULL_CREST } from './lib/asciiArt'
import { getCategoryTotals, hasValidCategoryTotals, normalizeAppState, toPersistedState } from './lib/appState'
import { buildAllWeekCategoryIndices } from './lib/categoryAllocation'
import { DEFAULT_CATEGORIES, LIFE_EXPECTANCY_MAX, LIFE_EXPECTANCY_MIN } from './lib/defaults'
import { createPosterCanvas, createSvgExport } from './lib/exportRender'
import { drawGridToContext, getGridLayout, getWeekIndexAtPoint } from './lib/gridRender'
import { clearStoredState, loadStateFromStorage, saveStateToStorage } from './lib/persistence'
import { generateReflectionInsights } from './lib/reflectionInsights'
import { decodeStateFromHash, encodeStateToHash } from './lib/shareState'
import { THEMES } from './lib/themes'
import { computeDerivedMetrics, getWeekDateRange, getWeekIndexForDate, parseDateInput } from './lib/weekMath'
import { useAppStore } from './store/useAppStore'
import type { Category, ColorScheme, Milestone } from './types'

interface TooltipState {
  weekIndex: number
  x: number
  y: number
}

interface Countdown {
  weeks: number
  days: number
  hours: number
  minutes: number
  seconds: number
}

function computeCountdown(birthDate: string, lifeExpectancyYears: number): Countdown {
  const birth = parseDateInput(birthDate)
  const endDate = new Date(birth.getTime())
  endDate.setUTCFullYear(endDate.getUTCFullYear() + lifeExpectancyYears)
  const remainingMs = Math.max(0, endDate.getTime() - Date.now())
  return {
    weeks: Math.floor(remainingMs / 604_800_000),
    days: Math.floor(remainingMs / 86_400_000),
    hours: Math.floor(remainingMs / 3_600_000),
    minutes: Math.floor(remainingMs / 60_000),
    seconds: Math.floor(remainingMs / 1_000),
  }
}

function formatNum(n: number): string {
  return n.toLocaleString()
}

function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function endDateFromInput(birthDate: string, years: number): Date {
  const endDate = parseDateInput(birthDate)
  endDate.setUTCFullYear(endDate.getUTCFullYear() + years)
  return endDate
}

function percentInputValue(value: number): string {
  return Number.isFinite(value) ? String(value) : '0'
}

function getWeekCategory(
  weekIndex: number,
  categoryIndices: number[],
  categories: Category[],
): Category | null {
  return categories[categoryIndices[weekIndex]] ?? null
}

function App() {
  const {
    birthDate,
    lifeExpectancyYears,
    categories,
    colorScheme,
    patternMode,
    milestones,
    notes,
    reminderEnabled,
    step,
    setBirthDate,
    setLifeExpectancyYears,
    updateCategory,
    setCategories,
    setColorScheme,
    setPatternMode,
    setMilestones,
    setNotes,
    setReminderEnabled,
    hydrate,
    setStep,
    reset,
  } = useAppStore()

  const [tooltip, setTooltip] = useState<TooltipState | null>(null)
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [isHydrated, setIsHydrated] = useState(false)
  const [countdown, setCountdown] = useState<Countdown | null>(null)
  const [gridCellSize, setGridCellSize] = useState(8)
  const [liveAnnouncement, setLiveAnnouncement] = useState('')
  const [blinkOn, setBlinkOn] = useState(true)
  const [milestoneDate, setMilestoneDate] = useState('')
  const [milestoneLabel, setMilestoneLabel] = useState('')
  const [milestoneType, setMilestoneType] = useState<Milestone['type']>('memory')
  const [scenarioActive, setScenarioActive] = useState(false)
  const [scenarioYears, setScenarioYears] = useState(lifeExpectancyYears)
  const [scenarioCategories, setScenarioCategories] = useState<Category[]>(categories)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const gridAreaRef = useRef<HTMLDivElement | null>(null)
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const importInputRef = useRef<HTMLInputElement | null>(null)

  const today = new Date().toISOString().slice(0, 10)
  const isBirthDateValid = birthDate.length > 0 && birthDate <= today
  const totals = useMemo(() => getCategoryTotals(categories), [categories])
  const categoryTotalsValid = hasValidCategoryTotals(categories)
  const theme = THEMES[colorScheme]

  const currentState = useMemo(() => toPersistedState({
    birthDate,
    lifeExpectancyYears,
    categories,
    colorScheme,
    patternMode,
    milestones,
    notes,
    reminderEnabled,
  }), [birthDate, lifeExpectancyYears, categories, colorScheme, patternMode, milestones, notes, reminderEnabled])

  const metrics = useMemo(() => {
    if (!isBirthDateValid) return null
    return computeDerivedMetrics(birthDate, lifeExpectancyYears)
  }, [birthDate, lifeExpectancyYears, isBirthDateValid])

  const gap = 1
  const layout = useMemo(() => {
    if (!metrics) return null
    return getGridLayout(metrics.totalWeeks, gridCellSize, gap)
  }, [gridCellSize, gap, metrics])

  const categoryIndices = useMemo(() => {
    if (!metrics || !categoryTotalsValid) return []
    return buildAllWeekCategoryIndices(metrics.weeksLived, metrics.totalWeeks, categories)
  }, [metrics, categories, categoryTotalsValid])

  const milestoneWeeks = useMemo(() => {
    if (!metrics || !birthDate) return new Set<number>()
    return new Set(milestones.flatMap((milestone) => {
      const index = getWeekIndexForDate(birthDate, milestone.date)
      return index === null || index >= metrics.totalWeeks ? [] : [index]
    }))
  }, [birthDate, metrics, milestones])

  const noteWeeks = useMemo(() => new Set(notes.map((note) => note.weekIndex)), [notes])

  const insights = useMemo(() => {
    if (!metrics) return []
    return generateReflectionInsights(metrics, categories)
  }, [metrics, categories])

  const showNotice = useCallback((message: string) => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current)
    setNotice(message)
    noticeTimerRef.current = setTimeout(() => setNotice(null), 3500)
  }, [])

  useEffect(() => {
    const fromHash = decodeStateFromHash(window.location.hash)
    if (fromHash) {
      hydrate(fromHash)
      showNotice('Loaded shared state.')
      setIsHydrated(true)
      return
    }

    if (window.location.hash.length > 1) showNotice('Invalid share link ignored.')

    const fromStorage = loadStateFromStorage()
    if (fromStorage) {
      hydrate(fromStorage)
      showNotice('Session restored.')
    }
    setIsHydrated(true)
  }, [hydrate, showNotice])

  useEffect(() => {
    if (!isHydrated || !birthDate) return
    saveStateToStorage(currentState)
  }, [birthDate, currentState, isHydrated])

  useEffect(() => {
    if (scenarioActive) return
    setScenarioYears(lifeExpectancyYears)
    setScenarioCategories(categories)
  }, [categories, lifeExpectancyYears, scenarioActive])

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--bg-primary', theme.bgPrimary)
    root.style.setProperty('--bg-surface', theme.bgSurface)
    root.style.setProperty('--text-primary', theme.textPrimary)
    root.style.setProperty('--text-muted', theme.textMuted)
    root.style.setProperty('--grid-empty', theme.gridEmpty)
    root.style.setProperty('--accent', theme.accent)
  }, [theme])

  useEffect(() => {
    if (step !== 'visualization' || !metrics || !gridAreaRef.current) return
    const computeSize = () => {
      const el = gridAreaRef.current
      if (!el) return
      const rows = metrics.gridRows
      const w = Math.max(240, el.clientWidth - 20)
      const h = Math.max(240, el.clientHeight - 20)
      const maxByW = Math.floor(w / 52) - gap
      const maxByH = Math.floor(h / rows) - gap
      setGridCellSize(Math.max(3, Math.min(maxByW, maxByH, 11)))
    }
    computeSize()
    const observer = new ResizeObserver(computeSize)
    observer.observe(gridAreaRef.current)
    return () => observer.disconnect()
  }, [step, metrics, gap])

  useEffect(() => {
    if (!metrics || !layout || !canvasRef.current) return
    const canvas = canvasRef.current
    canvas.width = layout.width
    canvas.height = layout.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    drawGridToContext(ctx, {
      totalWeeks: metrics.totalWeeks,
      weeksLived: metrics.weeksLived,
      categoryIndices,
      categories,
      patternMode,
      milestoneWeeks,
      noteWeeks,
      selectedWeek,
      cellSize: gridCellSize,
      gap,
      livedColor: theme.textMuted,
      emptyColor: theme.gridEmpty,
      currentColor: prefersReduced ? theme.accent : (blinkOn ? theme.accent : theme.textPrimary),
      plannedOpacity: 0.45,
    })
  }, [metrics, layout, categoryIndices, categories, patternMode, milestoneWeeks, noteWeeks, selectedWeek, gridCellSize, gap, theme, blinkOn])

  useEffect(() => {
    if (step !== 'visualization' || !metrics) return
    setSelectedWeek(metrics.todayWeekIndex)
  }, [step, metrics])

  useEffect(() => {
    if (step !== 'visualization') return
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) return
    const blinkInterval = setInterval(() => setBlinkOn((prev) => !prev), 800)
    return () => clearInterval(blinkInterval)
  }, [step])

  useEffect(() => {
    if (step !== 'visualization' || !isBirthDateValid) return
    const update = () => {
      const cd = computeCountdown(birthDate, lifeExpectancyYears)
      setCountdown(cd)
      document.title = `${formatNum(cd.weeks)} weeks - Memento Mori`
    }
    update()
    const interval = setInterval(update, 1000)
    return () => {
      clearInterval(interval)
      document.title = 'Memento Mori'
    }
  }, [step, birthDate, lifeExpectancyYears, isBirthDateValid])

  const getTooltipPos = useCallback((rx: number, ry: number) => {
    const el = gridAreaRef.current
    if (!el) return { x: rx + 12, y: ry + 12 }
    let x = rx + 12
    let y = ry + 12
    if (rx + 210 > el.clientWidth) x = rx - 200
    if (ry + 92 > el.clientHeight) y = ry - 92
    return { x: Math.max(4, x), y: Math.max(4, y) }
  }, [])

  const setTooltipByIndex = useCallback((index: number) => {
    const col = index % 52
    const row = Math.floor(index / 52)
    const rx = col * (gridCellSize + gap) + gridCellSize + 4
    const ry = row * (gridCellSize + gap) + 4
    const pos = getTooltipPos(rx, ry)
    setTooltip({ weekIndex: index, x: pos.x, y: pos.y })
  }, [getTooltipPos, gridCellSize, gap])

  const selectWeek = useCallback((index: number) => {
    if (!metrics) return
    setSelectedWeek(index)
    setTooltipByIndex(index)
    const range = getWeekDateRange(birthDate, index)
    const category = getWeekCategory(index, categoryIndices, categories)
    if (range) {
      const status = index < metrics.weeksLived ? 'lived' : index === metrics.weeksLived ? 'current' : 'planned'
      setLiveAnnouncement(`Week ${index + 1}, ${range.start} to ${range.end}, ${status}${category ? `, ${category.name}` : ''}`)
    }
  }, [birthDate, categories, categoryIndices, metrics, setTooltipByIndex])

  const onCanvasPoint = (clientX: number, clientY: number) => {
    if (!canvasRef.current || !metrics) return
    const rect = canvasRef.current.getBoundingClientRect()
    const x = clientX - rect.left
    const y = clientY - rect.top
    const index = getWeekIndexAtPoint(x, y, metrics.totalWeeks, gridCellSize, gap)
    if (index === null) {
      setTooltip(null)
      return
    }
    const pos = getTooltipPos(x, y)
    setTooltip({ weekIndex: index, x: pos.x, y: pos.y })
    setSelectedWeek(index)
  }

  const moveSelectedWeek = (delta: number) => {
    if (!metrics) return
    const from = selectedWeek ?? metrics.todayWeekIndex
    const next = Math.max(0, Math.min(metrics.totalWeeks - 1, from + delta))
    selectWeek(next)
  }

  const updateCategoryPercent = (id: string, key: 'pastPercent' | 'futurePercent', value: string) => {
    const parsed = Number.parseInt(value || '0', 10)
    updateCategory(id, { [key]: Math.max(0, Math.min(100, Number.isNaN(parsed) ? 0 : parsed)) })
  }

  const addMilestone = () => {
    if (!milestoneDate || !milestoneLabel.trim()) {
      showNotice('Add a milestone date and label.')
      return
    }
    setMilestones([
      ...milestones,
      {
        id: `milestone-${Date.now()}`,
        date: milestoneDate,
        label: milestoneLabel.trim(),
        type: milestoneType,
      },
    ])
    setMilestoneDate('')
    setMilestoneLabel('')
    setMilestoneType('memory')
  }

  const selectedNote = selectedWeek === null
    ? ''
    : notes.find((note) => note.weekIndex === selectedWeek)?.text ?? ''

  const updateSelectedNote = (text: string) => {
    if (selectedWeek === null) return
    const nextText = text.slice(0, 280)
    const withoutCurrent = notes.filter((note) => note.weekIndex !== selectedWeek)
    setNotes(nextText.trim() ? [...withoutCurrent, { weekIndex: selectedWeek, text: nextText }] : withoutCurrent)
  }

  const exportJson = () => {
    downloadBlob(
      new Blob([JSON.stringify(currentState, null, 2)], { type: 'application/json' }),
      `memento-mori-data-${new Date().toISOString().slice(0, 10)}.json`,
    )
    showNotice('JSON exported.')
  }

  const importJson = async (file: File | null) => {
    if (!file) return
    try {
      const imported = normalizeAppState(JSON.parse(await file.text()))
      if (!imported) {
        showNotice('Import failed: invalid state file.')
        return
      }
      hydrate(imported)
      showNotice('JSON imported.')
    } catch {
      showNotice('Import failed: invalid JSON.')
    } finally {
      if (importInputRef.current) importInputRef.current.value = ''
    }
  }

  const requestReminder = async () => {
    if (!('Notification' in window)) {
      showNotice('Reminders are not supported in this browser.')
      return
    }
    const permission = Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission()
    if (permission !== 'granted') {
      showNotice('Reminder permission was not granted.')
      setReminderEnabled(false)
      return
    }
    setReminderEnabled(true)
    window.setTimeout(() => {
      if (Notification.permission === 'granted') {
        new Notification('Memento Mori', { body: 'Review one week and one intention.' })
      }
    }, 60_000)
    showNotice('Local reminder enabled while this app is open.')
  }

  const startScenario = () => {
    setScenarioYears(lifeExpectancyYears)
    setScenarioCategories(categories.map((category) => ({ ...category })))
    setScenarioActive(true)
  }

  const updateScenarioFuture = (id: string, value: string) => {
    const parsed = Number.parseInt(value || '0', 10)
    setScenarioCategories((items) => items.map((category) =>
      category.id === id
        ? { ...category, futurePercent: Math.max(0, Math.min(100, Number.isNaN(parsed) ? 0 : parsed)) }
        : category,
    ))
  }

  const applyScenario = () => {
    setLifeExpectancyYears(scenarioYears)
    setCategories(scenarioCategories)
    setScenarioActive(false)
    showNotice('Scenario applied.')
  }

  const exportModel = metrics ? { state: currentState, metrics, generatedAt: new Date() } : null

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleExportPng = () => {
    if (!exportModel) return
    const canvas = createPosterCanvas(exportModel)
    const link = document.createElement('a')
    link.href = canvas.toDataURL('image/png')
    link.download = `memento-mori-${new Date().toISOString().slice(0, 10)}.png`
    link.click()
    showNotice(`PNG exported at ${canvas.width}x${canvas.height}.`)
  }

  const handleExportSvg = () => {
    if (!exportModel) return
    const svg = createSvgExport(exportModel)
    downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `memento-mori-${new Date().toISOString().slice(0, 10)}.svg`)
    showNotice('SVG exported.')
  }

  const handleExportPdf = async () => {
    if (!exportModel) return
    try {
      const { jsPDF } = await import('jspdf')
      const canvas = createPosterCanvas(exportModel)
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'px', format: [canvas.width, canvas.height] })
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, canvas.width, canvas.height)
      pdf.save(`memento-mori-${new Date().toISOString().slice(0, 10)}.pdf`)
      showNotice('PDF exported.')
    } catch {
      showNotice('PDF export is unavailable in this browser.')
    }
  }

  const handleShare = async () => {
    if (!birthDate) {
      showNotice('Enter birth date first.')
      return
    }
    const hash = encodeStateToHash(currentState)
    window.history.replaceState({}, '', `${window.location.pathname}#${hash}`)
    const url = `${window.location.origin}${window.location.pathname}#${hash}`
    try {
      await navigator.clipboard.writeText(url)
      showNotice('Link copied.')
    } catch {
      showNotice('Share link added to URL.')
    }
  }

  const handleReset = () => {
    clearStoredState()
    window.history.replaceState({}, '', window.location.pathname)
    reset()
    setTooltip(null)
    setSelectedWeek(null)
    setCountdown(null)
    setStep('input')
    document.title = 'Memento Mori'
    showNotice('Reset complete.')
  }

  const hoveredRange = tooltip && isBirthDateValid
    ? getWeekDateRange(birthDate, tooltip.weekIndex)
    : null
  const hoveredCategory = tooltip
    ? getWeekCategory(tooltip.weekIndex, categoryIndices, categories)
    : null
  const selectedRange = selectedWeek !== null && isBirthDateValid
    ? getWeekDateRange(birthDate, selectedWeek)
    : null
  const selectedCategory = selectedWeek !== null
    ? getWeekCategory(selectedWeek, categoryIndices, categories)
    : null

  const breakdownRows = metrics
    ? categories.map((category) => {
      const pastWeeks = Math.round((category.pastPercent / 100) * metrics.weeksLived)
      const futureWeeks = Math.round((category.futurePercent / 100) * metrics.weeksRemaining)
      return { category, pastWeeks, futureWeeks, delta: category.futurePercent - category.pastPercent }
    })
    : []

  const canRender = isBirthDateValid && categoryTotalsValid

  return (
    <main className="app">
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {liveAnnouncement}
      </div>

      <div className="top-bar">
        <h1>MEMENTO MORI</h1>
        {notice && <p className="notice" role="status">{notice}</p>}
        {step === 'visualization' && (
          <div className="top-bar-actions" aria-label="Export and state actions">
            <button type="button" onClick={handleShare} data-testid="copy-share-link-button">Share</button>
            <button type="button" onClick={handleExportPng} data-testid="export-png-button">PNG</button>
            <button type="button" onClick={handleExportSvg} data-testid="export-svg-button">SVG</button>
            <button type="button" onClick={handleExportPdf} data-testid="export-pdf-button">PDF</button>
            <button type="button" onClick={exportJson} data-testid="export-json-button">JSON</button>
            <button type="button" onClick={() => importInputRef.current?.click()} data-testid="import-json-button">Import</button>
            <button type="button" onClick={() => setStep('input')}>Edit</button>
            <button type="button" onClick={handleReset} data-testid="reset-button">Reset</button>
            <input
              ref={importInputRef}
              className="sr-only"
              type="file"
              accept="application/json"
              onChange={(e) => void importJson(e.target.files?.[0] ?? null)}
              aria-label="Import JSON data"
            />
          </div>
        )}
      </div>

      {step === 'input' && (
        <section className="onboarding" data-testid="onboarding-form">
          <div className="onboarding-inner">
            <pre className="ascii-art ascii-art--crest" aria-hidden="true">{SKULL_CREST}</pre>
            <h2 className="onboarding-title">Your life in weeks</h2>
            <p className="onboarding-sub">Set the horizon, then allocate lived and remaining time.</p>

            <div className="setup-grid">
              <div className="field">
                <label htmlFor="birthDate">Birth date</label>
                <input
                  id="birthDate"
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  max={today}
                  data-testid="birth-date-input"
                />
                {birthDate && !isBirthDateValid && (
                  <p className="field-error" role="alert">Date must be today or earlier.</p>
                )}
              </div>

              <div className="field">
                <label htmlFor="lifeExpectancy">Life expectancy: {lifeExpectancyYears} yrs</label>
                <div className="slider-group">
                  <input
                    id="lifeExpectancy"
                    type="range"
                    min={LIFE_EXPECTANCY_MIN}
                    max={LIFE_EXPECTANCY_MAX}
                    value={lifeExpectancyYears}
                    onChange={(e) => setLifeExpectancyYears(Number.parseInt(e.target.value, 10))}
                    data-testid="life-expectancy-slider"
                  />
                  <input
                    type="number"
                    min={LIFE_EXPECTANCY_MIN}
                    max={LIFE_EXPECTANCY_MAX}
                    value={lifeExpectancyYears}
                    aria-label="Life expectancy in years"
                    onChange={(e) =>
                      setLifeExpectancyYears(
                        Math.max(LIFE_EXPECTANCY_MIN, Math.min(LIFE_EXPECTANCY_MAX, Number.parseInt(e.target.value || '0', 10))),
                      )
                    }
                    data-testid="life-expectancy-input"
                  />
                </div>
              </div>
            </div>

            <section className="settings-row" aria-label="Theme and rendering settings">
              <div className="field">
                <label htmlFor="theme">Theme</label>
                <select
                  id="theme"
                  value={colorScheme}
                  onChange={(e) => setColorScheme(e.target.value as ColorScheme)}
                  data-testid="theme-select"
                >
                  <option value="obsidian">Obsidian</option>
                  <option value="paper">Paper</option>
                  <option value="midnight">Midnight</option>
                </select>
              </div>
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={patternMode}
                  onChange={(e) => setPatternMode(e.target.checked)}
                  data-testid="pattern-toggle"
                />
                Pattern overlays
              </label>
            </section>

            <section className="category-editor" aria-label="Category allocation editor">
              <div className="category-editor-head">
                <h3>Allocation</h3>
                <button type="button" onClick={() => setCategories(DEFAULT_CATEGORIES)}>Defaults</button>
              </div>
              <div className="category-grid-header" aria-hidden="true">
                <span>Name</span>
                <span>Color</span>
                <span>Past %</span>
                <span>Future %</span>
              </div>
              {categories.map((category) => (
                <div className="category-row" key={category.id} data-testid="category-row">
                  <input
                    aria-label={`${category.name} category name`}
                    value={category.name}
                    onChange={(e) => updateCategory(category.id, { name: e.target.value })}
                    data-testid={`category-name-${category.id}`}
                  />
                  <input
                    aria-label={`${category.name} color`}
                    type="color"
                    value={category.color}
                    onChange={(e) => updateCategory(category.id, { color: e.target.value })}
                    data-testid={`category-color-${category.id}`}
                  />
                  <input
                    aria-label={`${category.name} past percent`}
                    type="number"
                    min={0}
                    max={100}
                    value={percentInputValue(category.pastPercent)}
                    onChange={(e) => updateCategoryPercent(category.id, 'pastPercent', e.target.value)}
                    data-testid={`category-past-${category.id}`}
                  />
                  <input
                    aria-label={`${category.name} future percent`}
                    type="number"
                    min={0}
                    max={100}
                    value={percentInputValue(category.futurePercent)}
                    onChange={(e) => updateCategoryPercent(category.id, 'futurePercent', e.target.value)}
                    data-testid={`category-future-${category.id}`}
                  />
                </div>
              ))}
              <p className={categoryTotalsValid ? 'allocation-total valid' : 'allocation-total invalid'} data-testid="allocation-total">
                Past total {totals.past}% · Future total {totals.future}% {categoryTotalsValid ? '' : '· both must equal 100%'}
              </p>
            </section>

            <div className="form-actions">
              <button
                type="button"
                className="primary"
                disabled={!canRender}
                onClick={() => setStep('visualization')}
                data-testid="render-grid-button"
              >
                Begin
              </button>
            </div>
            <pre className="ascii-art ascii-art--rule" aria-hidden="true">{ROSE_RULE}</pre>
          </div>
        </section>
      )}

      {step === 'visualization' && metrics && (
        <div className="vis-body" data-testid="visualization-view">
          <div className="grid-area" ref={gridAreaRef}>
            <canvas
              ref={canvasRef}
              className="grid-canvas"
              tabIndex={0}
              role="grid"
              aria-roledescription="life week grid"
              aria-label={`Life grid: ${metrics.totalWeeks} weeks total, ${metrics.weeksLived} lived, ${metrics.weeksRemaining} remaining. Arrow keys navigate weeks.`}
              onMouseMove={(e) => onCanvasPoint(e.clientX, e.clientY)}
              onClick={(e) => onCanvasPoint(e.clientX, e.clientY)}
              onMouseLeave={() => setTooltip(null)}
              onTouchStart={(e) => {
                const t = e.touches[0]
                onCanvasPoint(t.clientX, t.clientY)
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') { e.preventDefault(); moveSelectedWeek(1) }
                else if (e.key === 'ArrowLeft') { e.preventDefault(); moveSelectedWeek(-1) }
                else if (e.key === 'ArrowDown') { e.preventDefault(); moveSelectedWeek(52) }
                else if (e.key === 'ArrowUp') { e.preventDefault(); moveSelectedWeek(-52) }
              }}
              data-testid="memento-grid"
            >
              Your life visualized as a grid of {metrics.totalWeeks} weeks.
              {metrics.weeksLived} weeks lived, {metrics.weeksRemaining} remaining.
            </canvas>

            {tooltip && hoveredRange && (
              <div className="tooltip" style={{ left: tooltip.x, top: tooltip.y }} data-testid="week-tooltip">
                <p>Week {tooltip.weekIndex + 1}</p>
                <p>{hoveredRange.start} - {hoveredRange.end}</p>
                <p>{tooltip.weekIndex < metrics.weeksLived ? 'Lived' : tooltip.weekIndex === metrics.weeksLived ? 'Now' : 'Planned'}</p>
                {hoveredCategory && <p>{hoveredCategory.name}</p>}
              </div>
            )}
          </div>

          <aside className="sidebar" data-testid="insights-panel">
            <section className="summary-panel" aria-label="Life grid summary">
              <p className="sidebar-label">Summary</p>
              <div className="summary-grid">
                <div><span>Weeks lived</span><strong>{formatNum(metrics.weeksLived)}</strong></div>
                <div><span>Weeks remaining</span><strong>{formatNum(metrics.weeksRemaining)}</strong></div>
                <div><span>Percent lived</span><strong>{metrics.percentLived.toFixed(1)}%</strong></div>
                <div><span>Current week</span><strong>{formatNum(metrics.todayWeekIndex + 1)}</strong></div>
                <div className="wide"><span>Estimated end</span><strong>{formatDate(endDateFromInput(birthDate, lifeExpectancyYears))}</strong></div>
              </div>
            </section>

            {selectedRange && (
              <section className="selected-week" aria-live="polite" data-testid="selected-week-summary">
                <p className="sidebar-label">Selected week</p>
                <p><strong>Week {selectedWeek !== null ? selectedWeek + 1 : metrics.todayWeekIndex + 1}</strong></p>
                <p>{selectedRange.start} - {selectedRange.end}</p>
                <p>{selectedCategory ? selectedCategory.name : 'Unallocated'}</p>
                <textarea
                  value={selectedNote}
                  onChange={(e) => updateSelectedNote(e.target.value)}
                  placeholder="Private note for this week"
                  aria-label="Private selected week note"
                  data-testid="selected-week-note"
                  maxLength={280}
                />
              </section>
            )}

            <section className="milestone-panel" aria-label="Milestones">
              <p className="sidebar-label">Milestones</p>
              <div className="milestone-form">
                <input
                  type="date"
                  value={milestoneDate}
                  onChange={(e) => setMilestoneDate(e.target.value)}
                  aria-label="Milestone date"
                  data-testid="milestone-date"
                />
                <input
                  value={milestoneLabel}
                  onChange={(e) => setMilestoneLabel(e.target.value)}
                  placeholder="Milestone label"
                  aria-label="Milestone label"
                  data-testid="milestone-label"
                />
                <select
                  value={milestoneType}
                  onChange={(e) => setMilestoneType(e.target.value as Milestone['type'])}
                  aria-label="Milestone type"
                >
                  <option value="memory">Memory</option>
                  <option value="decision">Decision</option>
                  <option value="goal">Goal</option>
                </select>
                <button type="button" onClick={addMilestone} data-testid="add-milestone-button">Add</button>
              </div>
              <div className="milestone-list">
                {milestones.map((milestone) => (
                  <p key={milestone.id}>
                    <strong>{milestone.date}</strong> {milestone.label}
                    <button
                      type="button"
                      onClick={() => setMilestones(milestones.filter((item) => item.id !== milestone.id))}
                      aria-label={`Remove milestone ${milestone.label}`}
                    >
                      Remove
                    </button>
                  </p>
                ))}
              </div>
            </section>

            {countdown && (
              <section aria-label="Remaining time" className="counters-section">
                <p className="sidebar-label">Life remaining</p>
                <div className="counters-compact">
                  <div><span>Weeks</span><strong>{formatNum(countdown.weeks)}</strong></div>
                  <div><span>Days</span><strong>{formatNum(countdown.days)}</strong></div>
                  <div><span>Hours</span><strong>{formatNum(countdown.hours)}</strong></div>
                  <div><span>Minutes</span><strong>{formatNum(countdown.minutes)}</strong></div>
                  <div className="wide"><span>Seconds</span><strong>{formatNum(countdown.seconds)}</strong></div>
                </div>
              </section>
            )}

            <section className="breakdown-panel" aria-label="Category allocation breakdown">
              <p className="sidebar-label">Allocation</p>
              <div className="breakdown-list">
                {breakdownRows.map(({ category, pastWeeks, futureWeeks, delta }) => (
                  <div className="breakdown-row" key={category.id}>
                    <span className="swatch" style={{ backgroundColor: category.color }} aria-hidden="true" />
                    <div>
                      <p>{category.name}</p>
                      <p>Past {category.pastPercent}% ({formatNum(pastWeeks)} wks) · Future {category.futurePercent}% ({formatNum(futureWeeks)} wks)</p>
                    </div>
                    <strong aria-label={`${category.name} planning delta`}>
                      {delta > 0 ? '+' : ''}{delta}%
                    </strong>
                  </div>
                ))}
              </div>
            </section>

            <section className="scenario-panel" aria-label="What if scenario">
              <p className="sidebar-label">Scenario</p>
              {!scenarioActive ? (
                <button type="button" onClick={startScenario} data-testid="start-scenario-button">Duplicate plan</button>
              ) : (
                <>
                  <label>
                    Scenario life expectancy
                    <input
                      type="number"
                      min={LIFE_EXPECTANCY_MIN}
                      max={LIFE_EXPECTANCY_MAX}
                      value={scenarioYears}
                      onChange={(e) => setScenarioYears(Math.max(LIFE_EXPECTANCY_MIN, Math.min(LIFE_EXPECTANCY_MAX, Number.parseInt(e.target.value || '0', 10))))}
                      data-testid="scenario-life-expectancy"
                    />
                  </label>
                  <div className="scenario-category-list">
                    {scenarioCategories.map((category) => (
                      <label key={category.id}>
                        {category.name} future %
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={category.futurePercent}
                          onChange={(e) => updateScenarioFuture(category.id, e.target.value)}
                        />
                      </label>
                    ))}
                  </div>
                  <p className="scenario-delta" data-testid="scenario-delta">
                    Remaining weeks delta: {formatNum(Math.max(0, scenarioYears * 52 - metrics.weeksLived) - metrics.weeksRemaining)}
                  </p>
                  <div className="scenario-actions">
                    <button type="button" onClick={applyScenario}>Apply</button>
                    <button type="button" onClick={() => setScenarioActive(false)}>Discard</button>
                  </div>
                </>
              )}
            </section>

            <section className="reminder-panel" aria-label="Reminders">
              <p className="sidebar-label">Reminder</p>
              <button
                type="button"
                onClick={reminderEnabled ? () => setReminderEnabled(false) : requestReminder}
                data-testid="reminder-toggle"
              >
                {reminderEnabled ? 'Disable reminder' : 'Enable local reminder'}
              </button>
              <p>Browser reminder support depends on notification permission and only runs while this app is open.</p>
            </section>

            <section className="reflection-panel" aria-label="Reflection prompts">
              <p className="sidebar-label">Reflection</p>
              <ol data-testid="reflection-insights">
                {insights.map((insight) => <li key={insight}>{insight}</li>)}
              </ol>
            </section>
          </aside>
        </div>
      )}
    </main>
  )
}

export default App
