import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

const readerEditions: unknown[] = JSON.parse(readFileSync(new URL('../src/data/reader-editions.json', import.meta.url), 'utf8'))

test('names, exact phrases, and invalid references have distinct Scripture results', async ({ page }) => {
  await page.goto('/ask')
  const input = page.getByRole('searchbox')
  for (const question of ['Who is Yahweh?', 'Who is I AM?']) {
    await input.fill(question)
    await input.press('Enter')
    const answer = page.locator('.conversation-turn').last()
    await expect(answer.getByRole('button', { name: 'Exodus 3:14', exact: true })).toBeVisible()
    if (question.includes('I AM')) await expect(answer.getByRole('button', { name: 'John 8:58', exact: true })).toBeVisible()
  }
  await input.fill('"God so loved the world"')
  await input.press('Enter')
  await expect(page.locator('.conversation-turn').last().getByRole('button', { name: 'John 3:16', exact: true })).toBeVisible()
  await input.fill('John 8:99')
  await input.press('Enter')
  const answer = page.locator('.conversation-turn').last()
  await expect(answer.getByText('The requested verse text is unavailable in this edition.')).toBeVisible()
  await expect(answer.locator('figure')).toHaveCount(0)
})

test('search all imported translations, then open and reload an exact edition citation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/ask?q=Who%20is%20Yahweh%3F')
  await page.getByText('Search Bible translations', { exact: true }).click()
  await page.getByRole('button', { name: 'Find verses', exact: true }).click()
  await expect(page.getByText(`Searched ${readerEditions.length} of ${readerEditions.length} editions.`, { exact: true })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/Could not load:/)).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'KJV matching verses', exact: true })).toContainText('LORD God')
  const asv = page.getByRole('region', { name: 'ASV matching verses', exact: true })
  await expect(asv).toContainText('Jehovah')
  await asv.getByRole('link', { name: 'Exodus 3:15 · ASV', exact: true }).click()
  await expect(page).toHaveURL(/translation=asv/)
  await expect(page.locator('[data-verse="15"]')).toHaveClass(/target-verse/)
  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Choose translation' })).toHaveValue('asv')
  await expect(page.locator('[data-verse="15"]')).toHaveClass(/target-verse/)
  await page.getByRole('link', { name: /Back to answer/ }).click()
  await expect(page.locator('.conversation-turn')).toContainText('Who is Yahweh?')
})

test('compare shows the same selected verse side by side in two editions', async ({ page }) => {
  await page.goto('/ask?q=Who%20is%20Yahweh%3F')
  await page.getByText('Search Bible translations', { exact: true }).click()
  await page.getByLabel('Verse to compare').selectOption('Exodus 3:15')
  await page.getByLabel('Second translation').selectOption('asv')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  const panel = page.getByRole('region', { name: 'Translation comparison' })
  await expect(panel.getByRole('heading', { name: 'Exodus 3:15 across translations' })).toBeVisible()
  await expect(panel.getByRole('article').first()).toContainText('The LORD')
  await expect(panel.getByRole('article').nth(1)).toContainText('Jehovah')
  await expect(panel.getByRole('link', { name: 'Read ASV in context' })).toHaveAttribute('href', /book=Exodus&chapter=3&verse=15.*translation=asv/)
})
