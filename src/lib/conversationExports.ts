type TranscriptRun = { text: string; href?: string; accent?: string; bold?: boolean; italic?: boolean }
type BlockKind = 'question' | 'heading' | 'answer' | 'quote' | 'caption'
type TranscriptBlock = { kind: BlockKind; runs: TranscriptRun[] }

export function downloadFile(filename: string, body: Blob) {
  const url = URL.createObjectURL(body)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

function webLink(href: string | undefined) {
  if (!href) return undefined
  try {
    const url = new URL(href, 'https://isjesusgod.online')
    return ['http:', 'https:'].includes(url.protocol) ? url.href : undefined
  } catch { return undefined }
}

function readRuns(node: Node, style: Omit<TranscriptRun, 'text'> = {}): TranscriptRun[] {
  if (node.nodeType === Node.TEXT_NODE) return [{ ...style, text: node.textContent ?? '' }]
  if (!(node instanceof HTMLElement)) return []
  if (node.hidden || node.getAttribute('aria-hidden') === 'true') return []
  const accent = node.classList.contains('study-jesus') ? 'FF868E'
    : node.classList.contains('study-angel') ? '60A5FA' : style.accent
  const href = webLink(node.dataset.exportHref ?? node.getAttribute('href') ?? undefined) ?? style.href
  return Array.from(node.childNodes).flatMap(child => readRuns(child, {
    href, accent,
    bold: style.bold || node.matches('strong, b'),
    italic: style.italic || node.matches('em, i'),
  }))
}

export function snapshotTranscript(thread: HTMLElement): TranscriptBlock[] {
  const selector = '.conversation-turn > .research-bubble, .conversation-turn h2, .conversation-turn > section > p, .conversation-turn blockquote, .conversation-turn figcaption, .conversation-turn > p:not([role])'
  return Array.from(thread.querySelectorAll<HTMLElement>(selector)).map(element => {
    const kind: BlockKind = element.classList.contains('research-bubble') ? 'question'
      : element.tagName === 'H2' ? 'heading' : element.tagName === 'BLOCKQUOTE' ? 'quote'
      : element.tagName === 'FIGCAPTION' ? 'caption' : 'answer'
    return { kind, runs: readRuns(element) }
  }).filter(block => block.runs.some(run => run.text.trim()))
}

export async function makeWordTranscript(thread: HTMLElement) {
  // Take the snapshot before loading the exporter. Never regenerate research for Word.
  const blocks = snapshotTranscript(thread)
  if (!blocks.length) throw new Error('There is no visible conversation to export.')
  const { AlignmentType, BorderStyle, Document, HeadingLevel, Packer, Paragraph, ExternalHyperlink, TextRun } = await import('docx')
  const paragraphs = blocks.map(({ kind, runs }) => {
    const isQuote = kind === 'quote'
    const isCaption = kind === 'caption'
    const isQuestion = kind === 'question'
    const isHeading = kind === 'heading'
    const children = runs.map(run => {
      const formatted = new TextRun({
        text: run.text,
        color: run.accent ?? (run.href ? '93C5FD' : isCaption ? 'B8B8C2' : 'F2F2F2'),
        bold: run.bold || isHeading, italics: run.italic,
        font: isQuote ? 'Georgia' : 'Segoe UI',
        size: isHeading ? 28 : isCaption ? 18 : 22,
        underline: run.href ? {} : undefined,
      })
      return run.href ? new ExternalHyperlink({ link: run.href, children: [formatted] }) : formatted
    })
    return new Paragraph({
      children,
      style: isHeading ? undefined : 'Transcript text',
      heading: isHeading ? HeadingLevel.HEADING_2 : undefined,
      alignment: isQuestion ? AlignmentType.RIGHT : AlignmentType.LEFT,
      shading: { fill: isQuestion ? '252525' : '101010' },
      indent: isQuestion ? { left: 1200, right: 160 } : isQuote || isCaption ? { left: 320 } : undefined,
      border: isQuote || isCaption ? { left: { style: BorderStyle.SINGLE, color: 'A62632', size: 14, space: 10 } } : undefined,
      spacing: { before: isQuestion ? 350 : isHeading ? 200 : 0, after: isQuote ? 30 : isQuestion ? 220 : 140, line: 310 },
      keepNext: isQuestion || isHeading || isQuote,
    })
  })
  return Packer.toBlob(new Document({
    title: 'Is Jesus God? — Scripture conversation',
    background: { color: '101010' },
    styles: { paragraphStyles: [{ id: 'Transcript text', name: 'Transcript text', basedOn: 'Normal' }] },
    sections: [{ children: paragraphs }],
  }))
}
