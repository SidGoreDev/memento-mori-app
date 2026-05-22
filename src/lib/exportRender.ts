import type { AppState, Category, DerivedMetrics } from '../types'
import { buildAllWeekCategoryIndices } from './categoryAllocation'
import { drawGridToContext, getGridLayout } from './gridRender'
import { THEMES } from './themes'
import { getWeekIndexForDate } from './weekMath'

export interface ExportModel {
  state: AppState
  metrics: DerivedMetrics
  generatedAt: Date
  title?: string
}

const EXPORT_MAX_EDGE = 4096
const EXPORT_PADDING = 72
const GRID_CELL = 8
const GRID_GAP = 1

function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function endDateFromState(state: AppState): Date {
  const date = new Date(`${state.birthDate}T00:00:00Z`)
  date.setUTCFullYear(date.getUTCFullYear() + state.lifeExpectancyYears)
  return date
}

function getBreakdownWeeks(category: Category, weeks: number, mode: 'past' | 'future'): number {
  return Math.round((category[mode === 'past' ? 'pastPercent' : 'futurePercent'] / 100) * weeks)
}

function escapeSvgText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export function createPosterCanvas(model: ExportModel): HTMLCanvasElement {
  const theme = THEMES[model.state.colorScheme]
  const layout = getGridLayout(model.metrics.totalWeeks, GRID_CELL, GRID_GAP)
  const legendHeight = 34 + model.state.categories.length * 26
  const width = Math.min(EXPORT_MAX_EDGE, Math.max(980, layout.width + EXPORT_PADDING * 2))
  const height = Math.min(EXPORT_MAX_EDGE, EXPORT_PADDING * 2 + 110 + layout.height + legendHeight)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = theme.bgPrimary
  ctx.fillRect(0, 0, width, height)

  ctx.fillStyle = theme.textPrimary
  ctx.font = '700 34px Courier New, monospace'
  ctx.fillText(model.title ?? 'Memento Mori', EXPORT_PADDING, 66)
  ctx.font = '18px Courier New, monospace'
  ctx.fillStyle = theme.textMuted
  ctx.fillText(`Generated ${formatDate(model.generatedAt)} · ${model.state.lifeExpectancyYears} year horizon · ends ${formatDate(endDateFromState(model.state))}`, EXPORT_PADDING, 96)

  ctx.fillStyle = theme.textPrimary
  ctx.font = '700 20px Courier New, monospace'
  const stats = [
    `${model.metrics.weeksLived.toLocaleString()} weeks lived`,
    `${model.metrics.weeksRemaining.toLocaleString()} weeks remaining`,
    `${model.metrics.percentLived.toFixed(1)}% lived`,
  ]
  stats.forEach((stat, index) => ctx.fillText(stat, EXPORT_PADDING + index * 285, 136))

  const gridX = Math.floor((width - layout.width) / 2)
  const gridY = 168
  ctx.save()
  ctx.translate(gridX, gridY)
  drawGridToContext(ctx, {
    totalWeeks: model.metrics.totalWeeks,
    weeksLived: model.metrics.weeksLived,
    categoryIndices: buildAllWeekCategoryIndices(
      model.metrics.weeksLived,
      model.metrics.totalWeeks,
      model.state.categories,
    ),
    categories: model.state.categories,
    patternMode: model.state.patternMode,
    milestoneWeeks: new Set(model.state.milestones.flatMap((milestone) => {
      const index = getWeekIndexForDate(model.state.birthDate, milestone.date)
      return index === null || index >= model.metrics.totalWeeks ? [] : [index]
    })),
    noteWeeks: new Set(model.state.notes.map((note) => note.weekIndex)),
    selectedWeek: null,
    cellSize: GRID_CELL,
    gap: GRID_GAP,
    livedColor: theme.textMuted,
    emptyColor: theme.gridEmpty,
    currentColor: theme.accent,
    plannedOpacity: 0.45,
  })
  ctx.restore()

  const legendY = gridY + layout.height + 48
  ctx.fillStyle = theme.textPrimary
  ctx.font = '700 18px Courier New, monospace'
  ctx.fillText('Allocation legend', EXPORT_PADDING, legendY)
  ctx.font = '15px Courier New, monospace'
  model.state.categories.forEach((category, index) => {
    const y = legendY + 30 + index * 26
    ctx.fillStyle = category.color
    ctx.fillRect(EXPORT_PADDING, y - 14, 18, 18)
    ctx.fillStyle = theme.textPrimary
    ctx.fillText(
      `${category.name}: past ${category.pastPercent}% (${getBreakdownWeeks(category, model.metrics.weeksLived, 'past').toLocaleString()} wks), future ${category.futurePercent}% (${getBreakdownWeeks(category, model.metrics.weeksRemaining, 'future').toLocaleString()} wks)`,
      EXPORT_PADDING + 30,
      y,
    )
  })

  return canvas
}

export function createSvgExport(model: ExportModel): string {
  const theme = THEMES[model.state.colorScheme]
  const layout = getGridLayout(model.metrics.totalWeeks, 6, 1)
  const width = Math.max(920, layout.width + 96)
  const height = 170 + layout.height + 80 + model.state.categories.length * 24
  const indices = buildAllWeekCategoryIndices(
    model.metrics.weeksLived,
    model.metrics.totalWeeks,
    model.state.categories,
  )
  const milestoneWeeks = new Set(model.state.milestones.flatMap((milestone) => {
    const index = getWeekIndexForDate(model.state.birthDate, milestone.date)
    return index === null || index >= model.metrics.totalWeeks ? [] : [index]
  }))
  const noteWeeks = new Set(model.state.notes.map((note) => note.weekIndex))

  const cells = Array.from({ length: model.metrics.totalWeeks }, (_, weekIndex) => {
    const row = Math.floor(weekIndex / 52)
    const col = weekIndex % 52
    const category = model.state.categories[indices[weekIndex]]
    const isPast = weekIndex < model.metrics.weeksLived
    const isCurrent = weekIndex === model.metrics.weeksLived
    const fill = isCurrent
      ? theme.accent
      : category
        ? category.color
        : isPast
          ? theme.textMuted
          : theme.gridEmpty
    const opacity = !isPast && !isCurrent && category ? '0.45' : '1'
    const x = 48 + col * 7
    const y = 154 + row * 7
    const note = noteWeeks.has(weekIndex) ? `<rect x="${x + 4}" y="${y}" width="2" height="2" fill="#ffffff" />` : ''
    const milestone = milestoneWeeks.has(weekIndex) ? `<rect x="${x}" y="${y + 4}" width="2" height="2" fill="${theme.accent}" />` : ''
    return `<g><rect x="${x}" y="${y}" width="6" height="6" fill="${fill}" opacity="${opacity}" />${note}${milestone}</g>`
  }).join('')

  const legend = model.state.categories.map((category, index) => {
    const y = 154 + layout.height + 48 + index * 24
    const label = escapeSvgText(`${category.name}: past ${category.pastPercent}%, future ${category.futurePercent}%`)
    return `<g><rect x="48" y="${y - 13}" width="16" height="16" fill="${category.color}" /><text x="74" y="${y}" fill="${theme.textPrimary}" font-size="15">${label}</text></g>`
  }).join('')

  const generatedSummary = escapeSvgText(`Generated ${formatDate(model.generatedAt)} · ${model.state.lifeExpectancyYears} year horizon · ends ${formatDate(endDateFromState(model.state))}`)
  const metricsSummary = escapeSvgText(`${model.metrics.weeksLived.toLocaleString()} weeks lived · ${model.metrics.weeksRemaining.toLocaleString()} weeks remaining · ${model.metrics.percentLived.toFixed(1)}% lived`)

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Memento Mori life calendar export">
  <rect width="100%" height="100%" fill="${theme.bgPrimary}" />
  <text x="48" y="62" fill="${theme.textPrimary}" font-size="34" font-weight="700">Memento Mori</text>
  <text x="48" y="94" fill="${theme.textMuted}" font-size="16">${generatedSummary}</text>
  <text x="48" y="128" fill="${theme.textPrimary}" font-size="18">${metricsSummary}</text>
  ${cells}
  ${legend}
</svg>`
}
