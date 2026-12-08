import { expect, test, type Page } from '@playwright/test'

async function mockDevice(page: Page, hold = false, corrupted?: string) {
  await page.addInitScript(({ hold: holdReplies, corrupted }) => {
    let request = 0
    const state = { messages: [] as Array<Record<string, unknown>>, workers: 0, terminated: 0 }
    Object.assign(window, { aiTest: state })
    Object.defineProperty(navigator, 'gpu', { configurable: true, value: {} })
    const realWorker = window.Worker
    class ModelWorker {
      onmessage: ((event: MessageEvent) => void) | null = null
      onerror: ((event: ErrorEvent) => void) | null = null
      postMessage(message: { kind: string; id: number }) {
        state.messages.push(message)
        const dispatch = (data: Record<string, unknown>) => this.onmessage?.(new MessageEvent('message', { data }))
        if (message.kind === 'enable') {
          setTimeout(() => dispatch({ kind: 'progress', percent: 34, text: 'Loading the Qwen model…' }), 20)
          setTimeout(() => dispatch({ kind: 'ready' }), 400)
        } else if (message.kind === 'generate' && !holdReplies) {
          request++
          const text = corrupted ?? (request === 1 ? 'The passage presents the Word as present in the beginning.' : 'This passage supplies related context.')
          setTimeout(() => dispatch({ kind: 'result', id: message.id, text }), 50)
        } else if (message.kind === 'generate' && holdReplies) {
          setTimeout(() => dispatch({ kind: 'generation-progress', id: message.id, tokens: 12, draft: 'The Word was present in the beginning.' }), 40)
        } else if (message.kind === 'stop') setTimeout(() => dispatch({ kind: 'result', id: message.id, stopped: true }), 20)
      }
      terminate() { state.terminated++ }
    }
    Object.defineProperty(window, 'Worker', {
      configurable: true,
      value: function (url: URL, options: WorkerOptions) {
        if (!String(url).includes('localQwen.worker')) return new realWorker(url, options)
        state.workers++
        return new ModelWorker()
      },
    })
  }, { hold, corrupted })
}

async function ask(page: Page, value: string) {
  const input = page.getByRole('searchbox', { name: 'Ask a question', exact: true })
  await input.fill(value)
  await input.press('Enter')
}
async function instructions(page: Page) {
  return await page.evaluate(() => (window as unknown as { aiTest: { messages: unknown[]; workers: number; terminated: number } }).aiTest)
}

test('starts automatically and sends the first queued question plus grounded follow-up', async ({ page }) => {
  await mockDevice(page)
  await page.goto('/ask?new=1')
  await expect(page.getByText('Local AI · optional', { exact: true })).toHaveCount(0)
  await ask(page, 'John 1:1')
  await expect(page.getByRole('figure').getByRole('button', { name: 'John 1:1', exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Local AI explanation' })).toContainText('The passage presents the Word as present in the beginning.')
  await expect(page.getByRole('region', { name: 'Local AI explanation' })).toContainText('Liquid LFM2.5-1.2B')
  await ask(page, 'And why?')
  await expect(page.getByRole('region', { name: 'Local AI explanation' })).toHaveCount(2)
  const sent = (await instructions(page)).messages
  expect(sent[0]).toEqual({ kind: 'enable', remember: false })
  expect(sent[1]).toMatchObject({ kind: 'generate', prompt: { question: 'John 1:1' } })
  expect(sent[2]).toMatchObject({ kind: 'generate', prompt: { question: 'And why?', prior: [{ question: 'John 1:1', assistant: 'The passage presents the Word as present in the beginning.' }] } })
  await ask(page, 'Why do Muslims not believe Jesus is to be divine?')
  await expect(page.getByRole('heading', { name: 'Evidence limits' })).toBeVisible()
  await expect(page.getByText(/did not run because search did not find/)).toBeVisible()
  expect((await instructions(page)).messages).toHaveLength(3)
  await page.reload()
  await expect(page.getByRole('region', { name: 'Local AI explanation' })).toHaveCount(2)
  expect((await instructions(page)).messages.filter((m) => (m as { kind: string }).kind === 'generate')).toHaveLength(0)
})

test('stopping discards generation while a new thread has none of the old thread context', async ({ page }) => {
  await mockDevice(page, true)
  await page.goto('/ask?new=1')
  await ask(page, 'Genesis 1:1')
  await expect(page.getByRole('figure').getByRole('button', { name: 'Genesis 1:1', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(page.getByText('Explanation stopped.', { exact: false })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Local AI explanation' })).toHaveCount(0)
  await page.getByRole('button', { name: 'New question' }).click()
  await ask(page, 'John 1:1')
  await expect(page.getByRole('complementary', { name: 'Draft local AI explanation' })).toBeVisible()
  const generated = (await instructions(page)).messages.filter(message => (message as { kind: string }).kind === 'generate')
  expect(generated[1]).toMatchObject({ prompt: { question: 'John 1:1', prior: [] } })
})

test('unsupported secure-context path leaves Scripture results available', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'isSecureContext', { configurable: true, value: false }))
  await page.goto('/ask?q=John%201%3A1')
  await expect(page.getByRole('region', { name: 'Local AI explanation' })).toHaveCount(0)
  await expect(page.getByRole('figure').getByRole('button', { name: 'John 1:1', exact: true })).toBeVisible()
})

test('shows completed draft prose, then recovers when the worker stalls', async ({ page }) => {
  await page.clock.install()
  await mockDevice(page, true)
  await page.goto('/ask?new=1')
  await ask(page, 'John 1:1')
  await expect(page.getByRole('complementary', { name: 'Draft local AI explanation' })).toContainText('The Word was present')
  await page.clock.fastForward(37_000)
  await expect(page.getByText('Local AI stopped after no response', { exact: false })).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Draft local AI explanation' })).toHaveCount(0)
  await expect(page.getByRole('figure').getByRole('button', { name: 'John 1:1', exact: true })).toBeVisible()
  expect((await instructions(page)).terminated).toBe(1)
})

test('corrupt model output never appears over the verified Scripture results', async ({ page }) => {
  await mockDevice(page, false, 'The Word was present. stray �ment. More fragments.')
  await page.goto('/ask?new=1')
  await ask(page, 'John 1:1')
  await expect(page.getByText('The on-device model did not produce a readable explanation', { exact: false })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Local AI explanation' })).toHaveCount(0)
  await expect(page.getByRole('figure').getByRole('button', { name: 'John 1:1', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('figure').getByRole('button', { name: 'John 1:1', exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Local AI explanation' })).toHaveCount(0)
})
