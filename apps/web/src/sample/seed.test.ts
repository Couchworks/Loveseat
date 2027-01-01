import {
  isKnownPublic,
  numberedParts,
  runEventSchema,
  showcaseFields,
  tracks,
  transcriptEntrySchema,
  vendors,
  workItemStatuses,
} from '@loveseat/shared'
import { expect, it } from 'vitest'
import { siteOrigin } from './seed/assets'
import { createSampleStore } from './store'

// The sample is what the Preview shows: it must keep every state the UI tells apart within reach.
it('covers every state the UI distinguishes, with only bundled images', () => {
  const store = createSampleStore()
  const items = store.workItems.map((sample) => sample.workItem)
  expect(new Set(items.map((item) => item.status))).toEqual(new Set(workItemStatuses))
  expect(new Set(items.map((item) => item.track))).toEqual(new Set([...tracks, null]))

  expect(store.runs.length).toBeGreaterThan(50)
  expect(new Set(store.runs.map((run) => run.vendor))).toEqual(new Set(vendors))
  expect(store.runs.some((run) => run.workItemKey === null)).toBe(true)
  expect(store.runs.some((run) => run.part !== null)).toBe(true)
  expect(store.runs.some((run) => run.persona && run.persona !== run.role)).toBe(true)
  expect(store.runs.some((run) => run.persona && run.persona === run.role)).toBe(true)
  expect(store.github.installations.some((one) => one.archived.length > 0)).toBe(true)
  expect(store.defaultRunnerId).not.toBeNull()
  expect(store.projects.some((project) => project.defaultRunnerId === null)).toBe(true)
  expect(store.projects.some((project) => project.defaultRunnerId !== null)).toBe(true)
  expect(store.github.installations.some((one) => one.repos.some((repo) => !isKnownPublic(one, repo)))).toBe(true)

  const events = [...store.events.values()].flat()
  for (const event of events) runEventSchema.parse(event)
  const kinds = transcriptEntrySchema.options.map((option) => option.shape.kind.value)
  expect(new Set(events.map((event) => event.entry.kind))).toEqual(new Set(kinds))

  const contributions = store.workItems.flatMap((sample) => sample.contributions)
  expect(contributions.some((one) => one.outcome === 'planned' && numberedParts(one.fields))).toBe(true)
  const guides = contributions
    .filter((one) => one.outcome === 'showcased')
    .map((one) => showcaseFields.parse(one.fields))
  const urls = [
    ...store.workItems.flatMap((sample) => sample.attachments.map((attachment) => attachment.url)),
    ...guides.flatMap((guide) =>
      guide.checks.flatMap((check) => [check.screenshot, check.video].filter((url) => url !== null)),
    ),
    ...contributions.flatMap((one) => [...one.markdown.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((found) => found[1])),
  ]
  expect(urls.length).toBeGreaterThan(5)
  expect(guides.some((guide) => guide.preview === null && guide.checks.some((check) => check.video))).toBe(true)
  for (const url of urls) expect(url.startsWith('/') || url.startsWith(`${siteOrigin()}/`)).toBe(true)
})
