import importedStudyData from '../data/interlinear-study.json'
import { scriptureSources, type ScriptureSource } from '../data/sources'

export type Morphology = Record<string, string>

export type StudyToken = {
  id: string
  sourceNodeId: number
  form: string
  lemma?: string
  normalizedSearch: string
  lemmaSearch: string
  strongNumber?: string | null
  strongCandidates?: string[]
  transliteration?: string | null
  dictionaryEntryId?: string | null
  morphology: Morphology
}

export type EnglishSpan = { start: number; end: number; text: string }

export type AlignmentGroup = {
  id: string
  english: EnglishSpan[]
  tokenIds: string[]
  reviewNote: string
  reviewStatus: 'reviewed'
}

export type StudyPassage = {
  id: string
  reference: string
  language: 'Hebrew' | 'Greek' | 'Hebrew / Aramaic'
  direction: 'rtl' | 'ltr'
  sourceRecordId: string
  edition: string
  exactText: string
  tokens: StudyToken[]
  alignmentGroups?: AlignmentGroup[]
  unalignedEnglishText?: EnglishSpan[]
}

export type StudySourceRecord = {
  id: string
  work: string
  location: string
  edition: string
  language: string
  version: string
  format: string
  coverage: string
  provenance: string
  license: string
  redistribution: string
  attribution?: string
}

export type StudyLexiconEntry = {
  id: string
  language: 'Hebrew' | 'Greek'
  strongNumber: string
  lemma?: string | null
  transliteration?: string | null
  definition?: string | null
  derivation?: string | null
  sourceRecordId: string
  pilotVerseReferences?: string[]
}

type StudyData = {
  schemaVersion: number
  sources: StudySourceRecord[]
  passages: StudyPassage[]
  lexiconEntries: StudyLexiconEntry[]
  importReport: {
    status: string
    checkedReferences: string[]
    missingVerses: unknown[]
    ambiguousMappings: unknown[]
    invalidTags: unknown[]
  }
}

export const studyData = importedStudyData as unknown as StudyData

export const studyPassages = studyData.passages

export const readerSources = scriptureSources.filter((source) =>
  ['deuteronomy-6-4', 'john-1-1', 'john-8-58'].includes(source.id),
)

export function normalizeStudyText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[םןךףץ]/g, (char) => ({ ם: 'מ', ן: 'נ', ך: 'כ', ף: 'פ', ץ: 'צ' })[char] ?? char)
    .toLocaleLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

export function getStudyPassage(id: string): StudyPassage | undefined {
  return studyPassages.find((passage) => passage.id === id)
}

export function getStudySource(id: string): StudySourceRecord | undefined {
  return studyData.sources.find((source) => source.id === id)
}

export function getStudyToken(passage: StudyPassage | undefined, tokenId: string): StudyToken | undefined {
  return passage?.tokens.find((token) => token.id === tokenId)
}

export function getTokenAlignment(passage: StudyPassage | undefined, tokenId: string): AlignmentGroup | undefined {
  return passage?.alignmentGroups?.find((group) => group.tokenIds.includes(tokenId))
}

export function getDictionaryEntry(token: StudyToken | undefined): StudyLexiconEntry | undefined {
  if (!token?.dictionaryEntryId) return undefined
  return studyData.lexiconEntries.find((entry) => entry.id === token.dictionaryEntryId)
}

export function searchReaderSources(query: string): ScriptureSource[] {
  const normalizedQuery = normalizeStudyText(query)
  if (!normalizedQuery) return []
  const queryIsReference = /\d/.test(query)
  const loadedSourceIds = new Set(readerSources.map((source) => source.id))
  return readerSources.filter((source) => {
    const corpus = getStudyPassage(source.id)
    const searchable = normalizeStudyText([
      source.location,
      source.text,
      ...source.keywords,
      corpus?.exactText ?? '',
      ...(corpus?.tokens.flatMap((token) => [token.form, token.lemma ?? '', token.transliteration ?? '', token.strongNumber ?? '']) ?? []),
    ].join(' '))
    const normalizedReference = normalizeStudyText(source.location)
    if (queryIsReference && (normalizedReference === normalizedQuery || normalizedReference.includes(normalizedQuery))) return true
    return loadedSourceIds.has(source.id) && searchable.includes(normalizedQuery)
  })
}

export function searchStudyLexicon(query: string, language: string, entries = studyData.lexiconEntries): StudyLexiconEntry[] {
  const normalizedQuery = normalizeStudyText(query)
  return entries.filter((entry) => {
    if (entry.language !== language) return false
    const searchValue = normalizeStudyText([
      entry.strongNumber,
      entry.lemma ?? '',
      entry.transliteration ?? '',
      entry.definition ?? '',
      entry.derivation ?? '',
    ].join(' '))
    return !normalizedQuery || searchValue.includes(normalizedQuery)
  })
}

export function getVerseSource(id: string): ScriptureSource | undefined {
  return scriptureSources.find((source) => source.id === id)
}
