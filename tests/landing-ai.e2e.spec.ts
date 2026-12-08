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

test('starts at Enter and holds the landing page until model readiness', async ({ page }) => {
  await page.clock.install()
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
  expect(await page.evaluate(() => (window as unknown as { local: { starts: number } }).local.starts)).toBe(0)
  await expect(page.getByRole('dialog', { name: 'Site loading' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Enter', exact: true }).click()
  const loading = page.getByRole('dialog', { name: 'Site loading' })
  await expect(loading.getByRole('progressbar')).toHaveAttribute('value', '23')
  await expect(loading.getByRole('button')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.clock.fastForward(10_000)
  await expect(page).toHaveURL('/')
  await expect(loading).toBeVisible()
  await page.evaluate(() => (window as unknown as { local: { ready: () => void } }).local.ready())
  await expect(page).toHaveURL('/welcome')
  await page.getByRole('navigation', { name: 'Study navigation' }).getByRole('link', { name: 'Ask a Question' }).click()
  await expect(page.getByText('Local AI · loading', { exact: true })).toHaveCount(0)
  const state = await page.evaluate(() => {
    const { starts, remembered } = (window as unknown as { local: { starts: number; remembered: boolean } }).local
    return { starts, remembered }
  })
  expect(state).toEqual({ starts: 1, remembered: false })
})

test('an unsupported browser offers Bible search instead of trapping the visitor', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'isSecureContext', { value: false }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Enter', exact: true }).click()
  const fallback = page.getByRole('dialog', { name: 'Local AI unavailable' })
  await expect(fallback).toContainText('Bible search still works')
  await expect(page).toHaveURL('/')
  await fallback.getByRole('button', { name: 'Continue without AI' }).click()
  await expect(page).toHaveURL('/welcome')
})

test('an idle download reports the timeout and permits retry', async ({ page }) => {
  await page.clock.install()
  await page.addInitScript(() => {
    const RealWorker = window.Worker
    Object.defineProperty(navigator, 'gpu', { configurable: true, value: {} })
    let attempts = 0
    class ModelWorker {
      onmessage: ((event: MessageEvent) => void) | undefined
      postMessage() {
        attempts++
        if (attempts === 2) queueMicrotask(() =>
          this.onmessage?.(new MessageEvent('message', { data: { kind: 'ready' } })))
      }
      terminate() {}
    }
    Object.defineProperty(window, 'Worker', { value: function (url: URL, options: WorkerOptions) {
      return String(url).includes('localQwen.worker') ? new ModelWorker() : new RealWorker(url, options)
    } })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Enter', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Site loading' })).toBeVisible()
  await page.clock.fastForward(121_000)
  const fallback = page.getByRole('dialog', { name: 'Local AI unavailable' })
  await expect(fallback).toContainText('stopped making progress')
  await fallback.getByRole('button', { name: 'Try again' }).click()
  await expect(page).toHaveURL('/welcome')
})

test('model startup failures identify whether the files loaded', async ({ page }) => {
  await page.addInitScript(() => {
    const RealWorker = window.Worker
    Object.defineProperty(navigator, 'gpu', { configurable: true, value: {} })
    class ModelWorker {
      onmessage: ((event: MessageEvent) => void) | undefined
      postMessage() {
        queueMicrotask(() => this.onmessage?.(new MessageEvent('message', {
          data: { kind: 'initialization-error', stage: 'session' },
        })))
      }
      terminate() {}
    }
    Object.defineProperty(window, 'Worker', { value: function (url: URL, options: WorkerOptions) {
      return String(url).includes('localQwen.worker') ? new ModelWorker() : new RealWorker(url, options)
    } })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Enter', exact: true }).click()
  const fallback = page.getByRole('dialog', { name: 'Local AI unavailable' })
  await expect(fallback).toContainText('The model files loaded, but the browser could not start Liquid')
  await expect(fallback.getByRole('button', { name: 'Continue without AI' })).toBeVisible()
})
