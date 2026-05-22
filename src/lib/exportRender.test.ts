import { describe, expect, it } from 'vitest'
import type { ExportModel } from './exportRender'
import { createSvgExport } from './exportRender'
import { DEFAULT_APP_STATE } from './defaults'

const model: ExportModel = {
  state: {
    ...DEFAULT_APP_STATE,
    birthDate: '1990-01-01',
    categories: [
      { id: 'work', name: 'Work & <Focus>', color: '#4A90D9', pastPercent: 100, futurePercent: 100 },
    ],
  },
  metrics: {
    totalWeeks: 52,
    weeksLived: 12,
    weeksRemaining: 40,
    percentLived: 23.0769230769,
    todayWeekIndex: 12,
    gridRows: 1,
    gridCols: 52,
  },
  generatedAt: new Date('2026-05-22T00:00:00Z'),
}

describe('createSvgExport', () => {
  it('escapes editable category names in SVG text', () => {
    const svg = createSvgExport(model)

    expect(svg).toContain('Work &amp; &lt;Focus&gt;')
    expect(svg).not.toContain('Work & <Focus>')
  })
})
