export type LexiconLanguage = 'English' | 'Greek' | 'Hebrew'

export type LexiconEntry = {
  id: string
  language: LexiconLanguage
  term: string
  transliteration?: string
  gloss: string
  note: string
  references: string[]
  sourceLabel: string
  sourceUrl: string
}

export const lexiconEntries: LexiconEntry[] = [
  {
    id: 'english-god', language: 'English', term: 'God',
    gloss: 'A supreme being or deity; the English Bible word commonly used to translate Hebrew and Greek terms for God or a god.',
    note: 'An English dictionary gloss describes common usage; it does not settle the referent or theology of a specific verse.',
    references: ['John 1:1', 'Deuteronomy 6:4'],
    sourceLabel: 'Merriam-Webster: god', sourceUrl: 'https://www.merriam-webster.com/dictionary/God',
  },
  {
    id: 'greek-theos', language: 'Greek', term: 'θεός', transliteration: 'theos (G2316)',
    gloss: 'God; a god or deity, depending on usage and context.',
    note: 'The lexical range does not determine how θεός functions in John 1:1; syntax and context must also be considered.',
    references: ['John 1:1', 'John 20:28'],
    sourceLabel: 'Strong’s Greek Lexicon, G2316', sourceUrl: 'https://biblehub.com/greek/2316.htm',
  },
  {
    id: 'greek-logos', language: 'Greek', term: 'λόγος', transliteration: 'logos (G3056)',
    gloss: 'Word, saying, message, account, or reason.',
    note: 'John’s prologue uses “the Word” as a title; a basic gloss alone does not explain the whole passage.',
    references: ['John 1:1', 'John 1:14'],
    sourceLabel: 'Strong’s Greek Lexicon, G3056', sourceUrl: 'https://biblehub.com/greek/3056.htm',
  },
  {
    id: 'hebrew-elohim', language: 'Hebrew', term: 'אֱלֹהִים', transliteration: 'elohim (H430)',
    gloss: 'God or gods; the referent and number are determined by context and grammar.',
    note: 'The ending is morphologically plural, but the word is also used for Israel’s God with singular reference. Form alone cannot prove a doctrine of plurality.',
    references: ['Deuteronomy 6:4'],
    sourceLabel: 'Strong’s Hebrew Lexicon, H430', sourceUrl: 'https://biblehub.com/hebrew/430.htm',
  },
  {
    id: 'hebrew-echad', language: 'Hebrew', term: 'אֶחָד', transliteration: 'echad (H259)',
    gloss: 'One; also used for a single item, a particular one, or first, according to context.',
    note: 'In Deuteronomy 6:4 it is translated “one.” Its dictionary range alone does not establish or refute later Trinitarian theology.',
    references: ['Deuteronomy 6:4'],
    sourceLabel: 'Strong’s Hebrew Lexicon, H259', sourceUrl: 'https://biblehub.com/hebrew/259.htm',
  },
]
