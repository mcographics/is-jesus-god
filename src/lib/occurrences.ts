import occurrencesUrl from '../data/n1904-occurrences.json?url'

type Index = Record<string, Record<string, number>>
let request: Promise<Index> | undefined

export function loadGreekOccurrences() {
  return request ??= fetch(occurrencesUrl).then(response => {
    if (!response.ok) throw new Error('The N1904 occurrence index could not load.')
    return response.json() as Promise<Index>
  }).catch(error => {
    request = undefined
    throw error
  })
}
