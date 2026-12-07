import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
const editions = JSON.parse(readFileSync('src/data/reader-editions.json', 'utf8')) as { translationId: string; abbreviation: string }[]
const audit = JSON.parse(readFileSync('reports/translation-inventory.audit.json', 'utf8')) as { registered: { translationId: string; books: string[]; sourcePage: string }[] }

for (const edition of editions) {
  test(`${edition.abbreviation} loads, navigates, and searches its own Scripture`, async ({ page }) => {
    await page.goto('/reader')
    const selector = page.getByRole('combobox', { name: 'Choose translation' })
    await selector.selectOption(edition.translationId)
    const book = audit.registered.find(item => item.translationId === edition.translationId)!.books[0]
    await expect(page.getByRole('heading', { name: `${book} 1`, exact: true })).toBeVisible()
    const quote = page.locator('.reader-english-verse').first()
    await expect(quote).not.toBeEmpty()
    const phrase = (await quote.textContent())!.trim().split(/\s+/).slice(0, 3).join(' ')
    const search = page.getByRole('searchbox', { name: 'Find a verse reference or phrase' })
    await search.fill(`${book} 1:1`)
    await page.getByRole('button', { name: /Open result/ }).click()
    await expect(page).toHaveURL(/chapter=1&verse=1/)
    await search.fill(phrase)
    await expect(page.locator('.reader-search-results button').first()).toBeVisible()
    await page.getByRole('combobox', { name: 'Choose chapter' }).selectOption('2')
    await expect(page.getByRole('heading', { name: `${book} 2`, exact: true })).toBeVisible()
    const bookPicker = page.getByRole('combobox', { name: 'Choose book' })
    await bookPicker.selectOption({ index: 1 })
    await expect(bookPicker).not.toHaveValue(await bookPicker.locator('option').first().getAttribute('value') ?? '')
    await expect(page.getByRole('link', { name: 'Edition details' })).toHaveAttribute('href', audit.registered.find(item => item.translationId === edition.translationId)!.sourcePage)
  })
}

test('KJV is the default and switches preserve available locations', async ({ page }) => {
  await page.goto('/reader?book=John&chapter=3&verse=16')
  const selector = page.getByRole('combobox', { name: 'Choose translation' })
  await expect(selector).toHaveValue('kjv')
  await expect(page.locator('[data-verse="16"] .reader-english-verse')).toContainText('only begotten Son')
  await selector.selectOption('asv')
  await expect(page.locator('[data-verse="16"]')).toHaveClass(/target-verse/)
  await expect(selector).toHaveValue('asv')
  await selector.selectOption('jps')
  await expect(page.getByText(/requested location is unavailable/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Genesis 1', exact: true })).toBeVisible()
  await selector.selectOption('kjv')
  await expect(page.locator('[data-verse="16"]')).toHaveClass(/target-verse/)
})

for (const corrupt of [false, true]) {
  test(`${corrupt ? 'Corrupted' : 'Missing'} edition gives a recoverable error`, async ({ page }) => {
    await page.route(/\/(?:assets\/kjv-[^/]+|editions\/kjv)\.json(?:\?.*)?$/, route => {
      // In Vite development the source also has a JavaScript ?import&url request.
      // Intercept the actual data fetch, not the asset URL module.
      if (route.request().resourceType() !== 'fetch') return route.continue()
      return route.fulfill(corrupt ? { status: 200, contentType: 'application/json', body: '{"translationId":"kjv","books":[{}]}' } : { status: 404 })
    })
    await page.goto('/reader')
    await expect(page.getByRole('alert')).toContainText(corrupt ? 'malformed Scripture records' : 'HTTP 404')
    await page.unrouteAll()
    await page.getByRole('button', { name: 'Retry edition' }).click()
    await expect(page.getByRole('heading', { name: 'Genesis 1', exact: true })).toBeVisible()
  })
}
