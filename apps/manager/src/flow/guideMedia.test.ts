import { showcaseFields } from '@loveseat/shared'
import { expect, it } from 'vitest'
import { guideMediaProblem } from './guideMedia.ts'

const png = { name: 'a.png', url: 'https://artifacts.test/runs/1/a.png', contentType: 'image/png', size: 1 }
const mp4 = { name: 'a.mp4', url: 'https://artifacts.test/runs/1/a.mp4', contentType: 'video/mp4', size: 1 }
const files = [png, mp4]

const problemOf = (check: Record<string, unknown>) =>
  guideMediaProblem(
    showcaseFields.parse({
      preview: null,
      checks: [{ title: 'Jump', steps: ['Press space'], expected: 'It jumps.', result: 'pass', ...check }],
    }),
    files,
  )

it('takes an image as a screenshot and a video beside it', () => {
  expect(problemOf({ screenshot: png.url, video: mp4.url })).toBeNull()
  expect(problemOf({ screenshot: null, video: mp4.url, result: 'not_checked' })).toBeNull()
})

it('refuses a file of the wrong kind, naming the check and the field', () => {
  expect(problemOf({ screenshot: mp4.url })).toBe(
    "Check 1's screenshot is video/mp4, not an image: put a video in its `video`.",
  )
  expect(problemOf({ screenshot: null, video: png.url })).toBe(
    "Check 1's video is image/png, not a video: put an image in its `screenshot`.",
  )
})

it('refuses a pass on a video alone', () => {
  expect(problemOf({ screenshot: null, video: mp4.url })).toMatch(/^Check 1 passes on a video alone/)
})
