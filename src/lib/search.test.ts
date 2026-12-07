import { describe, expect, it } from 'vitest'
import { answerQuestion, normalizeQuery } from './search'

describe('local question-to-evidence search', () => {
  it('finds a reviewed answer for the requested Jesus question', () => {
    const result = answerQuestion('Where did Jesus claim to be God?')
    expect(result.hasReviewedAnswer).toBe(true)
    expect(result.answer?.id).toBe('jesus-divinity')
    expect(result.sources.map((source) => source.location)).toContain('John 8:58')
  })

  it('looks up a verse reference and expands a verse range', () => {
    const single = answerQuestion('John 8:58')
    expect(single.sources.map((source) => source.id)).toEqual(['john-8-58'])
    const range = answerQuestion('Galatians 1:8–9')
    expect(range.sources.map((source) => source.id)).toEqual(['galatians-1-8', 'galatians-1-9'])
  })

  it('returns relevant passages without inventing a reviewed answer', () => {
    const result = answerQuestion('Tell me about Jesus and Abraham')
    expect(result.hasReviewedAnswer).toBe(false)
    expect(result.sources.some((source) => source.id === 'john-8-58')).toBe(true)
  })

  it('marks an unsupported question when the local collection has no relevant passage', () => {
    const result = answerQuestion('How many parables did Jesus tell?')
    expect(result.hasReviewedAnswer).toBe(false)
    expect(result.sources).toHaveLength(0)
  })

  it('normalizes punctuation and the long dash used in verse ranges', () => {
    expect(normalizeQuery('Galatians 1:8–9?')).toBe('galatians 1:8-9')
  })
})
