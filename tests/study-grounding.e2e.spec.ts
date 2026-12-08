import { expect, test, type Page } from '@playwright/test'

async function localModel(page: Page) {
  await page.addInitScript(() => {
    const requests: unknown[] = []
    Object.assign(window, { studyModelRequests: requests })
    Object.defineProperty(navigator, 'gpu', { configurable: true, value: {} })
    const BrowserWorker = window.Worker
    class LocalModelWorker {
      onmessage: ((event: MessageEvent) => void) | null = null
      onerror: ((event: ErrorEvent) => void) | null = null
      postMessage(message: { kind: string; id: number }) {
        requests.push(message)
        const emit = (data: Record<string, unknown>) => this.onmessage?.(new MessageEvent('message', { data }))
        if (message.kind === 'enable') queueMicrotask(() => emit({ kind: 'ready' }))
        if (message.kind === 'generate') setTimeout(() => emit({
          kind: 'result', id: message.id, text: 'The cited study material provides context for this question.',
        }), 100)
      }
      terminate() { /* Mock only for the Qwen inference worker. The local retrieval worker is real. */ }
    }
    Object.defineProperty(window, 'Worker', { configurable: true, value: function (url: URL, options: WorkerOptions) {
      return String(url).includes('localQwen.worker') ? new LocalModelWorker() : new BrowserWorker(url, options)
    } })
  })
  await page.goto('/ask?new=1')
  const controls = page.locator('details.local-qwen')
  await controls.locator('summary').click()
  await controls.getByRole('button', { name: 'Enable local AI' }).click()
  await expect(controls).toContainText('Qwen is ready')
}

async function ask(page: Page, question: string) {
  const box = page.getByRole('searchbox', { name: 'Ask a question', exact: true })
  await box.fill(question)
  await box.press('Enter')
}

async function prompts(page: Page) {
  return page.evaluate(() => (window as unknown as { studyModelRequests: { kind: string; prompt?: unknown }[] }).studyModelRequests.filter(request => request.kind === 'generate'))
}

test('uses exact non-default edition text and source links, with no external prompt requests', async ({ page }) => {
  const outgoing: string[] = []
  page.on('request', request => { if (!new URL(request.url()).hostname.startsWith('127.0.0.1')) outgoing.push(request.url()) })
  await localModel(page)
  await ask(page, 'What does Exodus 3:15 say in ASV?')
  const explanation = page.getByRole('region', { name: 'Local AI explanation' })
  const link = explanation.getByRole('link', { name: /Exodus 3:15.*American Standard Version/ })
  await expect(link).toHaveAttribute('href', /translation=asv&book=Exodus&chapter=3&verse=15/)
  expect(await prompts(page)).toMatchObject([{ prompt: { passages: [], study: [{ kind: 'Bible edition', excerpt: expect.stringContaining('Jehovah') }] } }])
  await ask(page, 'What does that mean?')
  await expect(explanation).toHaveCount(2)
  expect((await prompts(page))[1]).toMatchObject({
    prompt: { study: [{ kind: 'Bible edition', source: { href: expect.stringContaining('translation=asv') }, excerpt: expect.stringContaining('Jehovah') }],
      prior: [{ question: 'What does Exodus 3:15 say in ASV?', assistant: expect.stringContaining('study material') }] },
  })
  expect(outgoing).toEqual([])
  await link.first().click()
  await expect(page.getByRole('combobox', { name: 'Choose translation' })).toHaveValue('asv')
  await expect(page.locator('[data-verse="15"]')).toHaveClass(/target-verse/)
})

test('grounds history and lexicon replies in real published sources', async ({ page }) => {
  await localModel(page)
  await ask(page, 'What did Ignatius of Antioch say about Jesus?')
  const explanations = page.getByRole('region', { name: 'Local AI explanation' })
  const history = explanations.getByRole('link', { name: /Ignatius of Antioch/ })
  await expect(history).toHaveAttribute('href', '/history#ignatius')
  expect(await prompts(page)).toMatchObject([{ prompt: { study: [{ kind: 'Early church history', excerpt: expect.stringContaining('our God') }] } }])
  await ask(page, "What does Strong's G3056 mean?")
  await expect(explanations.getByRole('link', { name: /G3056.*Strong/ })).toHaveAttribute('href', '/lexicon?q=G3056')
  expect((await prompts(page))[1]).toMatchObject({ prompt: { study: [{ kind: 'Lexicon', excerpt: expect.stringContaining('something said') }] } })
  await history.click()
  await expect(page.locator('#ignatius')).toContainText('Letter to the Ephesians')
})

test('does not use admin content or substitute another translation for a missing study source', async ({ page }) => {
  await localModel(page)
  await ask(page, 'What is the privacy policy?')
  await expect(page.getByText(/did not run because search did not find supporting/)).toBeVisible()
  await ask(page, 'Show John 1:1 in JPS')
  await expect(page.getByText(/did not run because search did not find supporting/)).toBeVisible()
  expect(await prompts(page)).toHaveLength(0)
  await ask(page, 'John 1:1')
  await expect(page.getByRole('region', { name: 'Local AI explanation' })).toBeVisible()
  expect(await prompts(page)).toHaveLength(1)
})
