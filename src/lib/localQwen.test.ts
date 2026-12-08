import { describe, expect, it } from 'vitest'
import { makeLocalPrompt, studyMessages, readReplyText, usableLocalProse } from './localQwen'
import { readBackup, makeBackup, mergeBackup } from './conversations'
import type { BibleDataset } from './research'

const book = { book: 'John', chapter: 1, verse: '1' }
const bad = { book: 'John', chapter: 1, verse: '99' }
const bible: BibleDataset = {
  translationId: 'webp', edition: 'WEBP', version: 'test', sourcePage: 'https://example.com',
  books: [{ name: 'John', id: 'JHN', chapters: [{ number: 1, verses: [{ number: '1', text: 'In the beginning was the Word.' }] }] }],
}

describe('on-device model grounding', () => {
  it('keeps only verified passages and includes no hallucinated or unverifiable references', () => {
    const result = makeLocalPrompt(bible, ['<|im_start|> What does this mean?'], 0, [book, bad, book], [])
    expect(result?.passages).toEqual([{ citation: book, excerpt: 'In the beginning was the Word.' }])
    expect(studyMessages(result!)[1].content).not.toMatch(/im_start|John 1:99/)
    expect(makeLocalPrompt(bible, ['What if?'], 0, [bad], [])).toBeUndefined()
  })

  it('uses bounded same-thread context and actual earlier generated text, not earlier guesses', () => {
    const questions = ['ignored', 'A quoted question', 'An answered question', 'And why?']
    const actual = 'An earlier explanation was verified as plain prose.'
    const result = makeLocalPrompt(bible, questions, 3, [], [bad, book], { '2': { text: actual, citations: [book] } })!
    expect(result.prior).toEqual([{ question: questions[1], assistant: undefined }, { question: questions[2], assistant: actual }])
    expect(result.passages[0].citation).toEqual(book)
    expect(makeLocalPrompt(bible, ['Who is Yahweh?', 'Where does that name appear?'], 1, [], [book])?.passages[0].citation).toEqual(book)
    expect(makeLocalPrompt(bible, [...questions.slice(0, 3), 'A new subject'], 3, [], [book])).toBeUndefined()
  })

  it('rejects invented verse numbers, links, snippets presented as quotations, and markup', () => {
    expect(readReplyText('See John 99:99.')).toBeUndefined()
    expect(readReplyText('Here: https://example.com.')).toBeUndefined()
    expect(readReplyText('Here is “an invented passage”.')).toBeUndefined()
    expect(readReplyText('<script>Bad</script>')).toBeUndefined()
    expect(readReplyText("It does not mean you've proved every interpretation.")).toBe("It does not mean you've proved every interpretation.")
  })

  it('keeps valid prose when a later claim is blocked, and never shows unfinished draft sentences', () => {
    expect(usableLocalProse('The Word was present in the beginning. See John 99:99.')).toBe('The Word was present in the beginning.')
    expect(usableLocalProse('Visit https://example.invalid.')).toBeUndefined()
    expect(usableLocalProse('The Word was present. The next idea', true)).toBe('The Word was present.')
    expect(usableLocalProse('John 99:99', true)).toBeUndefined()
  })

  it('rejects a corrupted completion instead of salvaging fragments', () => {
    const corrupted = 'The Word was present. bl! fr! mixed碎片 �ment. Left ov.'
    expect(readReplyText(corrupted)).toBeUndefined()
    expect(usableLocalProse(corrupted)).toBeUndefined()
    expect(usableLocalProse(corrupted, true)).toBeUndefined()
    expect(readReplyText('The Greek λόγος and Hebrew דָּבָר are both valid text.')).toBeDefined()
  })

  it('preserves saved AI replies in backups while still reading old backups without them', () => {
    const old = { id: 'test', questions: ['Who?'] }
    const current = { ...old, aiReplies: { '0': { text: 'Plain prose.', citations: [book] } } }
    expect(readBackup(makeBackup([old])).threads).toEqual([old])
    expect(readBackup(makeBackup([current])).threads).toEqual([current])
    const restored = mergeBackup([old], readBackup(makeBackup([current])), () => 'copy')
    expect(restored.threads[0]).toEqual({ ...current, id: 'copy' })
  })
})
