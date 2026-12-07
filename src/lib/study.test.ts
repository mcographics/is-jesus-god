import { describe, expect, it } from 'vitest'
import { getStudyPassage, getStudyToken, searchReaderSources, searchStudyLexicon, studyData } from './study'
import { getSourceById } from '../data/sources'

describe('interlinear study data', () => {
  it('imports the exact pointed Hebrew and accented Greek pilot tokens', () => {
    const hebrew = getStudyPassage('deuteronomy-6-4')
    const greek = getStudyPassage('john-1-1')

    expect(hebrew?.tokens.map((token) => token.form).join(' ')).toBe('שְׁמַ֖ע יִשְׂרָאֵ֑ל יְהוָ֥ה אֱלֹהֵ֖ינוּ יְהוָ֥ה׀ אֶחָֽד')
    expect(greek?.tokens.map((token) => token.form).join(' ')).toBe('Ἐν ἀρχῇ ἦν ὁ Λόγος, καὶ ὁ Λόγος ἦν πρὸς τὸν Θεόν, καὶ Θεὸς ἦν ὁ Λόγος.')
    expect(hebrew?.tokens[0]?.morphology.tense).toBe('imperative')
    expect(greek?.tokens[1]?.morphology.case).toBe('dative')
  })

  it('keeps exact English WEBP text when spans are rendered as links', () => {
    for (const passage of studyData.passages) {
      const source = getSourceById(passage.id)
      expect(source).toBeDefined()
      const spans = passage.alignmentGroups?.flatMap((group) => group.english).sort((a, b) => a.start - b.start) ?? []
      let cursor = 0
      const reconstructed = spans.map((span) => {
        const before = source?.text.slice(cursor, span.start) ?? ''
        cursor = span.end
        return before + source?.text.slice(span.start, span.end)
      }).join('') + (source?.text.slice(cursor) ?? '')
      expect(reconstructed).toBe(source?.text)
    }
  })

  it('validates explicit one-to-many and many-to-one alignments and leaves an English copula unlinked', () => {
    const greek = getStudyPassage('john-1-1')
    const hebrew = getStudyPassage('deuteronomy-6-4')
    const oneToMany = greek?.alignmentGroups?.find((group) => group.id === 'john1-in-the-beginning')
    const manyToOne = hebrew?.alignmentGroups?.find((group) => group.id === 'deut6-our-god')

    expect(oneToMany?.english).toHaveLength(1)
    expect(oneToMany?.tokenIds).toHaveLength(2)
    expect(manyToOne?.english[0]?.text.split(/\s+/)).toHaveLength(2)
    expect(manyToOne?.tokenIds).toHaveLength(1)
    expect(hebrew?.alignmentGroups?.some((group) => group.english.some((span) => span.text === 'is'))).toBe(false)
  })

  it('keeps unresolved Hebrew Strong candidates separate from a selected number', () => {
    const hebrew = getStudyPassage('deuteronomy-6-4')
    const hear = getStudyToken(hebrew, 'bhsa-v3-97014')
    const ourGod = getStudyToken(hebrew, 'bhsa-v3-97017')

    expect(hear?.strongNumber).toBeNull()
    expect(hear?.strongCandidates?.length).toBeGreaterThan(1)
    expect(ourGod?.strongNumber).toBe('H430')
    expect(ourGod?.dictionaryEntryId).toBe('H430')
  })

  it('searches loaded references and original-language keywords locally', () => {
    expect(searchReaderSources('John 1:1').map((source) => source.id)).toContain('john-1-1')
    expect(searchReaderSources('λόγος').map((source) => source.id)).toContain('john-1-1')
    expect(searchReaderSources('not present in the local corpus')).toEqual([])
    expect(getStudyPassage('john-8-58')).toBeUndefined()
  })

  it('searches loaded lexicon entries by Strong number, lemma, and transliteration', () => {
    expect(searchStudyLexicon('G3056', 'Greek').some((entry) => entry.id === 'G3056')).toBe(true)
    expect(searchStudyLexicon('λόγος', 'Greek').some((entry) => entry.id === 'G3056')).toBe(true)
    expect(searchStudyLexicon('lógos', 'Greek').some((entry) => entry.id === 'G3056')).toBe(true)
    expect(searchStudyLexicon('H430', 'Hebrew').some((entry) => entry.id === 'H430')).toBe(true)
  })

  it('records importer gaps and warnings rather than inventing a mapping', () => {
    expect(studyData.importReport.checkedReferences).toEqual(['Deuteronomy 6:4', 'John 1:1'])
    expect(studyData.importReport.missingVerses).toEqual([])
    expect(studyData.importReport.invalidTags).toEqual([])
    expect(studyData.importReport.ambiguousMappings.length).toBeGreaterThan(0)
  })
})
