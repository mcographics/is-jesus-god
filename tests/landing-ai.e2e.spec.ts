import { expect, test } from '@playwright/test'

test('direct Ask still works without a model download', async ({ page }) => {
  await page.addInitScript(() => {
    const RealWorker = window.Worker
    Object.assign(window, { countQwen: 0 })
    Object.defineProperty(window, 'isSecureContext', { value: false })
    Object.defineProperty(window, 'Worker', { value: function (url: URL, options: WorkerOptions) {
      if (String(url).includes('localQwen.worker')) (window as unknown as { countQwen: number }).countQwen++
      return new RealWorker(url, options)
    } })
  })
  await page.goto('/ask?q=John%201%3A1')
  await expect(page.getByText('Local AI · optional', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('figure').getByRole('button', { name: 'John 1:1', exact: true })).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { countQwen: number }).countQwen)).toBe(0)
})

test('preloads one model before Enter and shares it across navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    const RealWorker = window.Worker
    Object.defineProperty(navigator, 'gpu', { configurable: true, value: {} })
    const local = { starts: 0, remembered: undefined as boolean | undefined, ready: () => {} }
    Object.assign(window, { local })
    class QwenMock {
      onmessage: ((event: MessageEvent) => void) | undefined
      postMessage(message: { kind: string; remember: boolean }) {
        if (message.kind !== 'enable') return
        local.starts++
        local.remembered = message.remember
        queueMicrotask(() => this.onmessage?.(new MessageEvent('message', { data: { kind: 'progress', percent: 23, text: 'Loading the Liquid model…' } })))
        local.ready = () => this.onmessage?.(new MessageEvent('message', { data: { kind: 'ready' } }))
      }
      terminate() {}
    }
    Object.defineProperty(window, 'Worker', { value: function (url: URL, options: WorkerOptions) {
      return String(url).includes('localQwen.worker') ? new QwenMock() : new RealWorker(url, options)
    } })
  })
  await page.goto('/')
  await expect.poll(() => page.evaluate(() => (window as unknown as { local: { starts: number } }).local.starts)).toBe(1)
  await expect(page.getByRole('dialog', { name: 'Site loading' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Enter', exact: true }).click()
  const loading = page.getByRole('dialog', { name: 'Site loading' })
  await expect(loading.getByRole('progressbar')).toHaveAttribute('value', '23')
  await expect(loading.getByRole('button')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await expect(page).toHaveURL('/welcome')
  await page.getByRole('navigation', { name: 'Study navigation' }).getByRole('link', { name: 'Ask a Question' }).click()
  await expect(page.getByText('Local AI · loading', { exact: true })).toHaveCount(0)
  await page.evaluate(() => (window as unknown as { local: { ready: () => void } }).local.ready())
  const state = await page.evaluate(() => {
    const { starts, remembered } = (window as unknown as { local: { starts: number; remembered: boolean } }).local
    return { starts, remembered }
  })
  expect(state).toEqual({ starts: 1, remembered: false })
})
