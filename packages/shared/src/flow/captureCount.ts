import type { ValidationGuide } from './fields.ts'

const counted = (count: number, one: string) => (count === 0 ? '' : `${count} ${one}${count === 1 ? '' : 's'}`)

/** The guide's distinct screenshots and videos in words, such as "3 screenshots and 1 video", or '' for none. */
export function captureCount(guide: Pick<ValidationGuide, 'checks'>) {
  const distinct = (urls: (string | null | undefined)[]) => new Set(urls.filter(Boolean)).size
  const screenshots = counted(distinct(guide.checks.map((check) => check.screenshot)), 'screenshot')
  const videos = counted(distinct(guide.checks.map((check) => check.video)), 'video')
  return [screenshots, videos].filter(Boolean).join(' and ')
}
