export type SpeakerKind = 'jesus' | 'divine' | 'angel' | 'other'

export type ScriptureSource = {
  id: string
  work: string
  book: string
  chapter: number
  verse: number
  location: string
  edition: string
  language: string
  text: string
  provenance: string
  speakerLabel?: string
  speakerKind?: SpeakerKind
  directSpeech?: string[]
  keywords: string[]
}

const webp = 'World English Bible, Protestant edition (WEBP)'
const base = 'https://ebible.org/engwebp'

export const scriptureSources: ScriptureSource[] = [
  {
    id: 'john-1-1', work: 'The Holy Bible', book: 'John', chapter: 1, verse: 1,
    location: 'John 1:1', edition: webp, language: 'English',
    text: 'In the beginning was the Word, and the Word was with God, and the Word was God.',
    provenance: `${base}/JHN01.htm`,
    keywords: ['Jesus', 'God', 'Word', 'logos', 'beginning', 'divinity', 'creation'],
  },
  {
    id: 'john-1-3', work: 'The Holy Bible', book: 'John', chapter: 1, verse: 3,
    location: 'John 1:3', edition: webp, language: 'English',
    text: 'All things were made through him. Without him, nothing was made that has been made.',
    provenance: `${base}/JHN01.htm`,
    keywords: ['Jesus', 'Word', 'creation', 'creator', 'made', 'all things'],
  },
  {
    id: 'john-1-14', work: 'The Holy Bible', book: 'John', chapter: 1, verse: 14,
    location: 'John 1:14', edition: webp, language: 'English',
    text: 'The Word became flesh and lived among us. We saw his glory, such glory as of the only born Son of the Father, full of grace and truth.',
    provenance: `${base}/JHN01.htm`,
    keywords: ['Jesus', 'Word', 'flesh', 'incarnation', 'Son', 'Father', 'glory'],
  },
  {
    id: 'john-8-58', work: 'The Holy Bible', book: 'John', chapter: 8, verse: 58,
    location: 'John 8:58', edition: webp, language: 'English',
    text: 'Jesus said to them, “Most certainly, I tell you, before Abraham came into existence, I AM.”',
    provenance: `${base}/JHN08.htm`, speakerLabel: 'Jesus', speakerKind: 'jesus',
    directSpeech: ['“Most certainly, I tell you, before Abraham came into existence, I AM.”'],
    keywords: ['Jesus', 'God', 'I AM', 'Abraham', 'claim', 'before', 'divinity'],
  },
  {
    id: 'john-10-30', work: 'The Holy Bible', book: 'John', chapter: 10, verse: 30,
    location: 'John 10:30', edition: webp, language: 'English',
    text: 'I and the Father are one.”',
    provenance: `${base}/JHN10.htm`, speakerLabel: 'Jesus', speakerKind: 'jesus',
    directSpeech: ['I and the Father are one.”'],
    keywords: ['Jesus', 'Father', 'one', 'unity', 'claim', 'divinity'],
  },
  {
    id: 'john-10-33', work: 'The Holy Bible', book: 'John', chapter: 10, verse: 33,
    location: 'John 10:33', edition: webp, language: 'English',
    text: 'The Jews answered him, “We don’t stone you for a good work, but for blasphemy, because you, being a man, make yourself God.”',
    provenance: `${base}/JHN10.htm`, speakerLabel: 'Jesus’ interlocutors', speakerKind: 'other',
    directSpeech: ['“We don’t stone you for a good work, but for blasphemy, because you, being a man, make yourself God.”'],
    keywords: ['Jesus', 'God', 'blasphemy', 'claim', 'divinity', 'interlocutors'],
  },
  {
    id: 'john-17-3', work: 'The Holy Bible', book: 'John', chapter: 17, verse: 3,
    location: 'John 17:3', edition: webp, language: 'English',
    text: 'This is eternal life, that they should know you, the only true God, and him whom you sent, Jesus Christ.',
    provenance: `${base}/JHN17.htm`, speakerLabel: 'Jesus', speakerKind: 'jesus',
    directSpeech: ['This is eternal life, that they should know you, the only true God, and him whom you sent, Jesus Christ.'],
    keywords: ['Jesus', 'Father', 'only true God', 'sent', 'eternal life', 'distinction', 'one God'],
  },
  {
    id: 'john-20-28', work: 'The Holy Bible', book: 'John', chapter: 20, verse: 28,
    location: 'John 20:28', edition: webp, language: 'English',
    text: 'Thomas answered him, “My Lord and my God!”',
    provenance: `${base}/JHN20.htm`, speakerLabel: 'Thomas', speakerKind: 'other',
    directSpeech: ['“My Lord and my God!”'],
    keywords: ['Jesus', 'Thomas', 'Lord', 'God', 'resurrection', 'confession', 'claim'],
  },
  {
    id: 'deuteronomy-6-4', work: 'The Holy Bible', book: 'Deuteronomy', chapter: 6, verse: 4,
    location: 'Deuteronomy 6:4', edition: webp, language: 'English',
    text: 'Hear, Israel: The LORD is our God. The LORD is one.',
    provenance: `${base}/DEU06.htm`, speakerLabel: 'Moses, addressing Israel', speakerKind: 'other',
    keywords: ['Israel', 'LORD', 'God', 'one', 'Shema', 'monotheism', 'continuity'],
  },
  {
    id: 'malachi-1-6', work: 'The Holy Bible', book: 'Malachi', chapter: 1, verse: 6,
    location: 'Malachi 1:6', edition: webp, language: 'English',
    text: '“A son honors his father, and a servant his master. If I am a father, then where is my honor? And if I am a master, where is the respect due me?” says the LORD of Armies to you priests who despise my name. “You say, ‘How have we despised your name?’',
    provenance: `${base}/MAL01.htm`, speakerLabel: 'The LORD of Armies (God; calls himself Father)', speakerKind: 'divine',
    directSpeech: ['“A son honors his father, and a servant his master. If I am a father, then where is my honor? And if I am a master, where is the respect due me?”'],
    keywords: ['LORD', 'Father', 'father', 'honor', 'Malachi', 'continuity'],
  },
  {
    id: 'exodus-3-14', work: 'The Holy Bible', book: 'Exodus', chapter: 3, verse: 14,
    location: 'Exodus 3:14', edition: webp, language: 'English',
    text: 'God said to Moses, “I AM WHO I AM,” and he said, “You shall tell the children of Israel this: ‘I AM has sent me to you.’”',
    provenance: `${base}/EXO03.htm`, speakerLabel: 'God (identified by the narrative)', speakerKind: 'divine',
    directSpeech: ['“I AM WHO I AM,”', '“You shall tell the children of Israel this: ‘I AM has sent me to you.’”'],
    keywords: ['God', 'LORD', 'I AM', 'Moses', 'name', 'Exodus', 'continuity'],
  },
  {
    id: 'galatians-1-8', work: 'The Holy Bible', book: 'Galatians', chapter: 1, verse: 8,
    location: 'Galatians 1:8', edition: webp, language: 'English',
    text: 'But even though we, or an angel from heaven, should preach to you any “good news” other than that which we preached to you, let him be cursed.',
    provenance: `${base}/GAL01.htm`, speakerLabel: 'Paul (letter writer)', speakerKind: 'other',
    keywords: ['Paul', 'angel', 'heaven', 'gospel', 'good news', 'competing', 'revelation', 'test'],
  },
  {
    id: 'galatians-1-9', work: 'The Holy Bible', book: 'Galatians', chapter: 1, verse: 9,
    location: 'Galatians 1:9', edition: webp, language: 'English',
    text: 'As we have said before, so I now say again: if any man preaches to you any “good news” other than that which you received, let him be cursed.',
    provenance: `${base}/GAL01.htm`, speakerLabel: 'Paul (letter writer)', speakerKind: 'other',
    keywords: ['Paul', 'gospel', 'good news', 'competing', 'revelation', 'test', 'received'],
  },
  {
    id: 'luke-1-30', work: 'The Holy Bible', book: 'Luke', chapter: 1, verse: 30,
    location: 'Luke 1:30', edition: webp, language: 'English',
    text: 'The angel said to her, “Don’t be afraid, Mary, for you have found favor with God.',
    provenance: `${base}/LUK01.htm`, speakerLabel: 'Gabriel (the angel sent to Mary)', speakerKind: 'angel',
    directSpeech: ['“Don’t be afraid, Mary, for you have found favor with God.'],
    keywords: ['angel', 'Gabriel', 'Mary', 'fear', 'God', 'annunciation'],
  },
]

export function getSourceById(id: string) {
  return scriptureSources.find((source) => source.id === id)
}
