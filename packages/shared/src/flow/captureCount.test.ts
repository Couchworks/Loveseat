import { expect, it } from 'vitest'
import { captureCount } from './captureCount.ts'

const check = (screenshot: string | null, video: string | null = null) => ({
  title: 'A check',
  steps: ['Look'],
  expected: 'It shows.',
  screenshot,
  video,
  result: 'pass' as const,
  note: '',
})

it.each([
  [[check(null)], ''],
  [[check('https://a/1.png')], '1 screenshot'],
  [[check(null, 'https://a/1.mp4'), check(null, 'https://a/2.mp4')], '2 videos'],
  [
    [
      check('https://a/1.png', 'https://a/1.mp4'),
      check('https://a/2.png'),
      check('https://a/3.png'),
      check('https://a/1.png'),
    ],
    '3 screenshots and 1 video',
  ],
])('counts each distinct file once', (checks, words) => {
  expect(captureCount({ checks })).toBe(words)
})
