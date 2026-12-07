import { labelFor, quoteFor, synthesize, type BibleDataset } from './research'
import type { Thread } from './conversations'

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

export async function makeWordTranscript(bible: BibleDataset, threads: Thread[]) {
  const { Document, HeadingLevel, Packer, Paragraph, ExternalHyperlink, TextRun } = await import('docx')
  const paragraphs = [
    new Paragraph({ text: 'Is Jesus God?', heading: HeadingLevel.TITLE }),
    new Paragraph({ text: 'Scripture research conversations · ' + bible.edition }),
  ]
  for (const thread of threads) {
    paragraphs.push(new Paragraph({ text: thread.questions[0] ?? 'Conversation', heading: HeadingLevel.HEADING_1 }))
    thread.questions.forEach((question, index) => {
      paragraphs.push(new Paragraph({ text: 'Question: ' + question, heading: HeadingLevel.HEADING_2 }))
      const result = synthesize(bible, question, thread.questions[index - 1])
      if (!result.length) paragraphs.push(new Paragraph('Not enough evidence in the local Scripture collection.'))
      for (const section of result) {
        paragraphs.push(new Paragraph({ text: section.heading, heading: HeadingLevel.HEADING_3 }))
        if (section.text) paragraphs.push(new Paragraph(section.text))
        for (const citation of section.citations) {
          paragraphs.push(new Paragraph(labelFor(citation) + ' (' + bible.edition + '): ' + quoteFor(bible, citation)))
        }
        if (section.attribution) paragraphs.push(new Paragraph({ children: [new ExternalHyperlink({
          link: section.attribution.url, children: [new TextRun({ text: section.attribution.label, style: 'Hyperlink' })],
        })] }))
      }
    })
  }
  return Packer.toBlob(new Document({ sections: [{ children: paragraphs }] }))
}
