import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import bhsaUrl from '../data/bhsa-verses.json?url'
import greekUrl from '../data/n1904-verses.json?url'

type Corpus = Record<string, Record<string, Record<string, [text: string, language: string]>>>
export default function OriginalTexts() {
  const [params, setParams] = useSearchParams()
  const greek = params.get('edition') === 'n1904'
  const [result, setResult] = useState<{ greek: boolean; data: Corpus }>()
  const [error, setError] = useState(false)
  const corpus = result?.greek === greek ? result.data : undefined
  useEffect(() => {
    const controller = new AbortController()
    fetch(greek ? greekUrl : bhsaUrl, { signal: controller.signal }).then(response => {
      if (!response.ok) throw new Error('Original text download failed')
      return response.json() as Promise<Corpus>
    }).then(data => setResult({ greek, data })).catch(() => {
      if (!controller.signal.aborted) setError(true)
    })
    return () => controller.abort()
  }, [greek])
  const books = Object.keys(corpus ?? {})
  const requestedBook = params.get('book') ?? ''
  const book = books.includes(requestedBook) ? requestedBook : books[0]
  const chapters = Object.keys(corpus?.[book] ?? {})
  const requestedChapter = params.get('chapter') ?? ''
  const chapter = chapters.includes(requestedChapter) ? requestedChapter : chapters[0]

  const targetVerse = params.get('verse')
  useEffect(() => {
    if (corpus && targetVerse) document.getElementById(`native-verse-${targetVerse}`)?.scrollIntoView({ block: 'center' })
  }, [corpus, book, chapter, targetVerse])

  return <section className="content-page native-reader">
    <Link to="/sources">← Sources and editions</Link>
    <h1>Original-language texts</h1>
    <p>Read the source editions using their own verse numbering and word forms.</p>
    <div className="reader-study-actions">
      <label>Edition <select aria-label="Edition" value={greek ? 'n1904' : 'bhsa'} onChange={event => { setError(false); setParams({ edition: event.target.value }) }}>
        <option value="bhsa">BHSA v3 · Hebrew and Aramaic</option><option value="n1904">N1904 · Greek</option>
      </select></label>
      {corpus && <><label>Book <select value={book} onChange={event => setParams({ edition: greek ? 'n1904' : 'bhsa', book: event.target.value })}>{books.map(name => <option key={name}>{name}</option>)}</select></label>
      <label>Chapter <select value={chapter} onChange={event => setParams({ edition: greek ? 'n1904' : 'bhsa', book, chapter: event.target.value })}>{chapters.map(number => <option key={number}>{number}</option>)}</select></label></>}
    </div>
    <p>{greek ? <a href="https://doi.org/10.5281/zenodo.13117911">CBLC · Nestle 1904 Text-Fabric 1.0.0</a> : <a href="https://doi.org/10.17026/dans-z6y-skyh">ETCBC · BHSA Text-Fabric v3 · CC BY-NC 4.0</a>}{greek && <> · <a href={import.meta.env.BASE_URL + "n1904-license.txt"}>MIT license</a></>}</p>
    {error ? <p role="alert">The source edition could not load.</p> : !corpus ? <p role="status">Loading original text…</p> :
      <div className="native-verses" dir={greek ? 'ltr' : 'rtl'}>{Object.entries(corpus[book]?.[chapter] ?? {}).map(([verse, [text, language]]) => <p key={verse} id={`native-verse-${verse}`} className={targetVerse === verse ? 'native-target' : undefined}><small>{verse}</small> <span lang={greek ? 'grc' : language === 'Hebrew' ? 'he' : undefined}>{text}</span>{language === 'Aramaic present' && <small> · <bdi>{language}</bdi></small>}</p>)}</div>}
  </section>
}
