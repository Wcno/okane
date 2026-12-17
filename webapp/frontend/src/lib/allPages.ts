import type { RecordPage } from './recordPage'

/** More pages than any User's history fills; a guard against a server that never stops paging. */
const PAGE_LIMIT = 1000

/**
 * Every record of a paged list, in the order the pages give them. A record
 * registered between two pages shifts the offsets; `identify` keeps any record
 * that arrives twice only once.
 */
export async function allPages<Entry>(
  load: (page: number) => Promise<RecordPage<Entry>>,
  identify: (record: Entry) => string | number,
): Promise<Entry[]> {
  const records: Entry[] = []
  const seen = new Set<string | number>()
  let page: number | null = 1
  for (let loaded = 0; page !== null && loaded < PAGE_LIMIT; loaded += 1) {
    const result: RecordPage<Entry> = await load(page)
    for (const record of result.records) {
      const key = identify(record)
      if (seen.has(key)) continue
      seen.add(key)
      records.push(record)
    }
    page = result.nextPage
  }
  if (page !== null) throw new Error("Incomplete report")
  return records
}
