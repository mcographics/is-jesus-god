import { describe, expect, it } from 'vitest'
import { indexCrossReferences, indexDictionary, indexNative, passageQueries, searchDictionary, searchNative } from './studySearch'
import type { StudyLexiconEntry } from './study'

describe('study search', () => {
  it('keeps numbered books distinct from the unnumbered book and expands ranges', () => {
    expect(passageQueries('Compare 1 John 1:1–2 and John 1:1', ['John', '1 John'])).toEqual([
      { book: '1 John', chapter: 1, verse: '1' },
      { book: '1 John', chapter: 1, verse: '2' },
      { book: 'John', chapter: 1, verse: '1' },
    ])
  })
  it('normalizes Greek and Hebrew marks for lookup while preserving the exact wording', () => {
    const greek = 'Ἐν ἀρχῇ ἦν ὁ Λόγος'
    const hebrew = 'בְּ רֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים'
    const index = indexNative({ JHN: { '1': { '1': [greek, 'Greek'] } }, Genesis: { '1': { '1': [hebrew, 'Hebrew'] } } })
    expect(searchNative(index, 'λογοσ').map(row => row.text)).toEqual([greek])
    expect(searchNative(index, 'אלהים').map(row => row.text)).toEqual([hebrew])
    expect(searchNative(index, 'λογ')).toEqual([])
  })
  it('finds source Strong numbers exactly and ranks headword matches before definition matches', () => {
    const prefix = { language: 'Greek', sourceRecordId: 'Test dictionary' } as const
    const entries: StudyLexiconEntry[] = [
      { ...prefix, id: 'G2', strongNumber: 'G2', definition: 'logos' },
      { ...prefix, id: 'G30', strongNumber: 'G30', lemma: 'λόγος', transliteration: 'lógos' },
      { ...prefix, id: 'G300', strongNumber: 'G300', definition: 'logos in use' },
    ]
    const index = indexDictionary(entries)
    expect(searchDictionary(index, 'Strong’s G0030').map(row => row.id)).toEqual(['G30'])
    expect(searchDictionary(index, 'logos').map(row => row.id)).toEqual(['G30', 'G2', 'G300'])
  })
  it('retains cross-reference ranges and uses source vote order', () => {
    const refs = indexCrossReferences('From Verse\tTo Verse\tVotes\nJohn.1.1\tGen.1.1\t5\nJohn.1.1\tCol.1.15-Col.1.17\t7\n')
    expect(refs.get('John.1.1')).toEqual([{ target: 'Col.1.15-Col.1.17', votes: 7 }, { target: 'Gen.1.1', votes: 5 }])
  })
})
