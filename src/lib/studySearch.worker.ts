import { findStudyHits, studySourceLabels } from './studyLookup'
import type { StudyGroup, StudyReport, StudyScope, StudySource } from './studySearch'

type Request = { id: number; query: string; scope: StudyScope; returnTo: string }

self.addEventListener('message', async (event: MessageEvent<Request>) => {
  const { id, scope, returnTo } = event.data
  const query = event.data.query.slice(0, 160).trim()
  const sources = scope === 'all' ? Object.keys(studySourceLabels) as StudySource[] : [scope]
  let finished = 0
  await Promise.all(sources.map(async source => {
    const group: StudyGroup = { source, label: studySourceLabels[source], hits: [] }
    let unavailable = false
    try { group.hits = await findStudyHits(source, query, returnTo) }
    catch { unavailable = true }
    self.postMessage({ id, group, unavailable, done: ++finished === sources.length } satisfies StudyReport)
  }))
})
