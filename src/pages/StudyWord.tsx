import { useEffect, useId, useState, type ComponentProps } from 'react'
import { createPortal } from 'react-dom'
import { getDictionaryEntry, type StudyLexiconEntry, type StudyToken } from '../lib/study'

export default function StudyWord({ tokens, matches = [], children, onClick, ...props }: ComponentProps<'button'> & { tokens: StudyToken[]; matches?: StudyLexiconEntry[] }) {
  const id = useId()
  const [anchor, setAnchor] = useState<DOMRect>()

  useEffect(() => {
    if (!anchor) return
    const close = () => setAnchor(undefined)
    function onKey(event: KeyboardEvent) { if (event.key === 'Escape') close() }
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [anchor])

  const width = Math.min(310, window.innerWidth - 16)
  const left = anchor ? Math.max(8, Math.min(anchor.left, window.innerWidth - width - 8)) : 8
  const below = anchor && window.innerHeight - anchor.bottom >= Math.min(anchor.top, 140)

  return <>
    <button {...props} aria-describedby={anchor ? id : undefined}
      onPointerEnter={event => { if (event.pointerType === 'mouse') setAnchor(event.currentTarget.getBoundingClientRect()) }}
      onPointerLeave={() => setAnchor(undefined)}
      onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setAnchor(event.currentTarget.getBoundingClientRect()) }}
      onBlur={() => setAnchor(undefined)}
      onClick={event => { setAnchor(undefined); onClick?.(event) }}
    >{children}</button>
    {anchor && createPortal(<div id={id} role="tooltip" className="reader-word-preview" style={{
      width, left, ...(below ? { top: anchor.bottom + 6 } : { bottom: window.innerHeight - anchor.top + 6 }),
      maxHeight: Math.max(24, (below ? window.innerHeight - anchor.bottom : anchor.top) - 14),
    }}>
      {tokens.map(token => {
        const dictionary = getDictionaryEntry(token)
        const candidate = matches.length === 1 ? matches[0] : undefined
        const definition = (dictionary?.definition ?? candidate?.definition)?.trim()
        const summary = definition && definition.length > 100 ? definition.slice(0, 98).replace(/\s+\S*$/, '') + '…' : definition
        return <div key={token.id}>
          <strong><bdi>{token.form}</bdi></strong> {token.transliteration || dictionary?.transliteration || candidate?.transliteration}
          <span> · {token.strongNumber ?? (candidate ? candidate.strongNumber + ' · dictionary match only' : matches.length > 1 ? 'Multiple dictionary matches' : 'No verified Strong’s tag')}</span>
          <p>{summary || 'No verified dictionary definition for this form.'}</p>
          {Object.entries(token.morphology).length > 0 && <p>{Object.values(token.morphology).slice(0, 5).map(value => value.replaceAll('_', ' ')).join(' · ')}</p>}
        </div>
      })}
    </div>, document.body)}
  </>
}
