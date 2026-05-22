import { expect, test } from '@playwright/test'

test('share payload roundtrip preserves key inputs and categories', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('birth-date-input').fill('1994-06-15')
  await page.getByTestId('life-expectancy-input').fill('90')
  await page.getByTestId('category-name-play').fill('Wonder')
  await page.getByTestId('theme-select').selectOption('paper')
  await page.getByTestId('render-grid-button').click()
  await page.getByTestId('copy-share-link-button').click()

  const hash = await page.evaluate(() => window.location.hash)
  expect(hash).toContain('v3.')

  await page.goto(`/shared${hash}`)
  await expect(page.getByTestId('birth-date-input')).toHaveValue('1994-06-15')
  await expect(page.getByTestId('life-expectancy-input')).toHaveValue('90')
  await expect(page.getByTestId('category-name-play')).toHaveValue('Wonder')
  await expect(page.getByTestId('theme-select')).toHaveValue('paper')
})

test('grid supports keyboard navigation and accessible selected week summary', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('birth-date-input').fill('1990-01-01')
  await page.getByTestId('render-grid-button').click()

  const grid = page.getByTestId('memento-grid')
  await grid.focus()
  await grid.press('ArrowRight')

  await expect(page.getByTestId('week-tooltip')).toBeVisible()
  const firstText = (await page.getByTestId('selected-week-summary').textContent()) ?? ''

  await grid.press('ArrowRight')
  const secondText = (await page.getByTestId('selected-week-summary').textContent()) ?? ''
  expect(secondText).not.toBe(firstText)
})

test('insights panel renders five reflection prompts and category deltas', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('birth-date-input').fill('1990-01-01')
  await page.getByTestId('render-grid-button').click()

  await expect(page.getByTestId('reflection-insights').locator('li')).toHaveCount(5)
  await expect(page.getByTestId('insights-panel')).toContainText('+')
})

test('reset clears local persisted state and hash state', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('birth-date-input').fill('1989-10-03')
  await page.getByTestId('render-grid-button').click()
  await page.getByTestId('copy-share-link-button').click()
  await page.getByTestId('reset-button').click()

  const [hash, stored] = await page.evaluate(() => [
    window.location.hash,
    localStorage.getItem('memento-mori-state'),
  ])

  expect(hash).toBe('')
  expect(stored).toBeNull()
  await expect(page.getByTestId('birth-date-input')).toHaveValue('')
})

test('exports svg through a download path', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('birth-date-input').fill('1990-01-01')
  await page.getByTestId('render-grid-button').click()

  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId('export-svg-button').click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toContain('.svg')
})

test('supports milestones, notes, scenario mode, and data export', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest')
  await page.getByTestId('birth-date-input').fill('1990-01-01')
  await page.getByTestId('render-grid-button').click()

  await page.getByTestId('memento-grid').focus()
  await page.getByTestId('memento-grid').press('ArrowRight')
  await page.getByTestId('selected-week-note').fill('Remember this week')
  await expect(page.getByTestId('selected-week-note')).toHaveValue('Remember this week')

  await page.getByTestId('milestone-date').fill('2030-01-01')
  await page.getByTestId('milestone-label').fill('Next chapter')
  await page.getByTestId('add-milestone-button').click()
  await expect(page.getByTestId('insights-panel')).toContainText('Next chapter')

  await page.getByTestId('start-scenario-button').click()
  await page.getByTestId('scenario-life-expectancy').fill('95')
  await expect(page.getByTestId('scenario-delta')).toContainText('Remaining weeks delta')

  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId('export-json-button').click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toContain('.json')
})
