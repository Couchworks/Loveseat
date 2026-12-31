import type { ValidationGuide } from '@loveseat/shared'
import type { NewAttachment } from '../artifacts/attachments.ts'

/** URLs the guide's checks name, screenshots and videos alike, for finish to confirm with the Worker. */
export const guideMediaUrls = (guide: ValidationGuide) =>
  guide.checks.flatMap((check) => [check.screenshot, check.video].filter((url) => url !== null))

/**
 * What is wrong with the kinds of file the guide's checks name, or null. An Agent can't watch a video, so a video alone
 * never makes a check pass.
 */
export function guideMediaProblem(guide: ValidationGuide, files: NewAttachment[]) {
  const typeOf = (url: string) => files.find((file) => file.url === url)?.contentType ?? ''
  for (const [at, check] of guide.checks.entries()) {
    const name = `Check ${at + 1}`
    if (check.screenshot && !typeOf(check.screenshot).startsWith('image/')) {
      return `${name}'s screenshot is ${typeOf(check.screenshot)}, not an image: put a video in its \`video\`.`
    }
    if (check.video && !typeOf(check.video).startsWith('video/')) {
      return `${name}'s video is ${typeOf(check.video)}, not a video: put an image in its \`screenshot\`.`
    }
    if (check.result === 'pass' && check.video && !check.screenshot) {
      return `${name} passes on a video alone, which you can't watch: add a screenshot that shows it, or mark it \`not_checked\`.`
    }
  }
  return null
}
