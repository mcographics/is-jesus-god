import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('history, Word export, clear and restore all work locally', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Enter' }).click()
  await expect(page.getByText('Your conversations stay in this browser')).toBeVisible()
  const nav = page.getByRole('navigation', { name: 'Study navigation' })
  await nav.getByRole('link', { name: 'Early Church History' }).click()
  await expect(page.getByRole('link', { name: 'First Council of Nicaea: the creed' })).toBeVisible()
  await nav.getByRole('link', { name: 'Ask a Question' }).click()
  const question = 'Where does Jesus claim to be God?'
  await page.getByRole('searchbox').fill(question)
  await page.getByRole('searchbox').press('Enter')
  await expect(page.getByRole('button', { name: 'John 8:58', exact: true }).first()).toBeVisible()
  await page.goto('/ask')
  await expect(page.getByRole('button', { name: question })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.unified-sidebar')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.getByText('Export, import or clear history').click()
  const backupPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download this session' }).click()
  const backup = await backupPromise
  const backupPath = await backup.path()
  expect(backupPath).not.toBeNull()
  const body = JSON.parse(await readFile(backupPath!, 'utf8'))
  expect(body.threads[0].questions).toEqual([question])
  const wordPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download Word (.docx)' }).click()
  const word = await wordPromise
  expect(word.suggestedFilename()).toMatch(/\.docx$/)
  const wordBytes = await readFile((await word.path())!)
  expect(wordBytes.subarray(0, 2).toString()).toBe('PK')
  expect(wordBytes.includes(Buffer.from('word/document.xml'))).toBe(true)
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: 'Clear chat history' }).click()
  await expect(page.getByText('Local chat history cleared.')).toBeVisible()
  await expect(page.getByRole('button', { name: question })).toHaveCount(0)
  await page.getByLabel('Import session backup').setInputFiles({
    name: backup.suggestedFilename(), mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(body)),
  })
  await expect(page.getByText('Session restored.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: question })).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(page.getByRole('button', { name: question })).toHaveAttribute('aria-pressed', 'true')
})
