import { expect, it } from 'vitest'
import { showcaseFields } from './fields.ts'
import { capturesShowcaseExample, previewShowcaseExample } from './showcaseExamples.ts'

it('reads a guide stored before checks had videos as having none', () => {
  const guide = showcaseFields.parse({
    preview: null,
    checks: [{ title: 'It opens', steps: ['Open it'], expected: 'It opens.', screenshot: null, result: 'pass' }],
  })
  expect(guide.checks[0].video).toBeNull()
})

it('shows Showcasers examples that pass their own contract', () => {
  for (const example of [previewShowcaseExample, capturesShowcaseExample]) {
    expect(showcaseFields.parse(example)).toEqual(example)
  }
})
