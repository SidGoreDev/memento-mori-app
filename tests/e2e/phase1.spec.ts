import { expect, test } from '@playwright/test'

test('desktop flow renders categorized grid, insights, and png export', async ({ page }) => {
  await page.goto('/')

  await page.getByTestId('birth-date-input').fill('1990-01-01')
  await expect(page.getByTestId('allocation-total')).toContainText('Past total 100%')
  await page.getByTestId('render-grid-button').click()

  await expect(page.getByTestId('visualization-view')).toBeVisible()
  await expect(page.getByTestId('insights-panel')).toContainText('Weeks lived')
  await expect(page.getByTestId('insights-panel')).toContainText('Work')
  await expect(page.getByTestId('memento-grid')).toBeVisible()

  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId('export-png-button').click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toContain('memento-mori-')
  expect(download.suggestedFilename()).toContain('.png')
})

test('category totals must be valid before rendering', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('birth-date-input').fill('1990-01-01')
  await page.getByTestId('category-past-work').fill('30')

  await expect(page.getByTestId('allocation-total')).toContainText('both must equal 100%')
  await expect(page.getByTestId('render-grid-button')).toBeDisabled()
})

test.describe('mobile friendliness', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('mobile viewport keeps layout usable', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('birth-date-input').fill('1990-01-01')
    await page.getByTestId('render-grid-button').click()

    await expect(page.getByTestId('visualization-view')).toBeVisible()

    const horizontalOverflow = await page.evaluate(() => {
      const { scrollWidth, clientWidth } = document.documentElement
      return scrollWidth > clientWidth + 1
    })

    expect(horizontalOverflow).toBe(false)
  })
})
