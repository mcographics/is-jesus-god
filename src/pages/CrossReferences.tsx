import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Citation } from '../lib/research'
import referencesUrl from '../../Data/cross-references/cross_references.txt?url'

const osis = 'Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev'.split(' ')
const usfm = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ')

let request: Promise<string> | undefined
function loadReferences() {
  return request ??= fetch(referencesUrl).then(response => {
    if (!response.ok) throw new Error('Cross-reference download failed')
    return response.text()
  }).catch(error => {
    request = undefined
    throw error
  })
}

export default function CrossReferences({ books, bookIndex, chapter, verse, returnTo, edition, onPreview }: {
  books: { id: string; name: string; chapters: { number: number; verses: { number: string }[] }[] }[]
  bookIndex: number
  chapter: number
  verse: string
  returnTo: string
  edition: string
  onPreview?: (citation: Citation) => void
}) {
  const [data, setData] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const key = `${osis[usfm.indexOf(books[bookIndex]?.id)]}.${chapter}.${verse}\t`
  const related = data ? data.split('\n').filter(line => line.startsWith(key)).flatMap(line => {
    const [, target, votes] = line.split('\t')
    const [abbreviation, targetChapter, targetVerse] = target.split('-')[0].split('.')
    const book = books.find(item => item.id === usfm[osis.indexOf(abbreviation)])
    if (!book) return []
    const targetRecord = book.chapters.find(entry => entry.number === Number(targetChapter))
    if (!targetRecord?.verses.some(entry => entry.number === targetVerse)) return []
    const params = new URLSearchParams({ book: book.name, chapter: targetChapter, verse: targetVerse, from: returnTo, translation: edition })
    return [{ citation: { book: book.name, chapter: Number(targetChapter), verse: targetVerse }, target, votes: Number(votes), label: `${book.name} ${targetChapter}:${targetVerse}`, href: `/reader?${params}` }]
  }).sort((a, b) => b.votes - a.votes) : []

  async function load() {
    setStatus('loading')
    try { setData(await loadReferences()); setStatus('ready') }
    catch { setStatus('error') }
  }

  return <section className="reader-cross-references" id="cross-references" aria-label="Cross-references">
    <h2>Cross-references · {books[bookIndex]?.name} {chapter}:{verse}</h2>
    {status !== 'ready' && <button type="button" className="button button-quiet" disabled={status === 'loading'} onClick={() => void load()}>{status === 'loading' ? 'Loading…' : status === 'error' ? 'Retry cross-references' : 'Show related passages'}</button>}
    {status === 'ready' && (related.length > 0 ? <ul>{related.map((entry, index) => <li key={`${entry.target}-${index}`}><Link to={entry.href} onClick={event => { if (onPreview && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) { event.preventDefault(); onPreview(entry.citation) } }}>{entry.label}</Link>{entry.target.includes('-') && ' (range starts here)'}</li>)}</ul> : <p>No matching passages in this edition.</p>)}
    <p><a href="https://www.openbible.info/labs/cross-references/">OpenBible.info</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · Ranked by source votes</p>
  </section>
}
