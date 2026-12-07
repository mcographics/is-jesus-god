import { findPassageReferences, loadBible, quoteFor, readerEditions, releaseBible, type Citation } from './research'
import { queryVerseIndex, scriptureNameStudy } from './verseIndex'

export type TranslationHit = { citation: Citation; text: string }
export type TranslationGroup = { id: string; label: string; hits: TranslationHit[] }
export type TranslationUpdate = { id: number; finished: number; total: number; group?: TranslationGroup; unavailable?: string }

self.addEventListener('message', async (event: MessageEvent<{ id: number; query: string; edition: string }>) => {
  const { id, query, edition } = event.data
  const editions = edition === 'all' ? readerEditions : readerEditions.filter(entry => entry.translationId === edition)
  let finished = 0
  for (const entry of editions) {
    const update: TranslationUpdate = { id, finished: ++finished, total: editions.length }
    try {
      const bible = await loadBible(entry.translationId)
      const explicit = findPassageReferences(bible, query)
      const selected = explicit.length ? explicit : scriptureNameStudy(query)?.citations ?? queryVerseIndex(bible, query, 4)
      const hits = selected.flatMap(citation => {
        const text = quoteFor(bible, citation)
        return text ? [{ citation, text }] : []
      }).slice(0, 6)
      if (hits.length) update.group = { id: entry.translationId, label: entry.abbreviation, hits }
    } catch { update.unavailable = entry.abbreviation }
    finally { releaseBible(entry.translationId) }
    self.postMessage(update)
  }
})
