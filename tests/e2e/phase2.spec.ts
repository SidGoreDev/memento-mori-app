import { expect, test } from '@playwright/test'

test('restores input state from localStorage on reload', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('birth-date-input').fill('1987-03-22')
  await page.getByTestId('theme-select').selectOption('paper')
  await page.waitForFunction(() => localStorage.getItem('memento-mori-state')?.includes('1987-03-22'))
  await page.reload()

  await expect(page.getByTestId('birth-date-input')).toHaveValue('1987-03-22')
  await expect(page.getByTestId('theme-select')).toHaveValue('paper')
})

test('loads state from URL hash share payload before localStorage', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('birth-date-input').fill('1992-11-19')
  await page.getByTestId('theme-select').selectOption('midnight')
  await page.getByTestId('render-grid-button').click()
  await page.getByTestId('copy-share-link-button').click()

  const hash = await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('memento-mori-state') || '{}')
    state.birthDate = '2001-01-01'
    localStorage.setItem('memento-mori-state', JSON.stringify(state))
    return window.location.hash
  })

  await page.goto(`/shared${hash}`)
  await expect(page.getByTestId('birth-date-input')).toHaveValue('1992-11-19')
  await expect(page.getByTestId('theme-select')).toHaveValue('midnight')
})

test('allows editing category names, colors, and percentages', async ({ page }) => {
  await page.goto('/')

  await page.getByTestId('category-name-work').fill('Calling')
  await page.getByTestId('category-color-work').fill('#336699')
  await page.getByTestId('category-past-work').fill('30')
  await page.getByTestId('category-past-family').fill('25')

  await expect(page.getByTestId('allocation-total')).toContainText('Past total 100%')
  await expect(page.getByTestId('category-name-work')).toHaveValue('Calling')
  await expect(page.getByTestId('category-color-work')).toHaveValue('#336699')
})
