import type { ValidationGuide } from '@loveseat/shared'
import { expect, it } from 'vitest'
import type { ContributionRow, RunRow, WorkItemRow } from '../db/schema.ts'
import { reportComment, type ReportFacts } from './reportComment.ts'

const artifactsUrl = 'https://artifacts.test'
const shot = `${artifactsUrl}/private/runs/9/check-1.png`
const clip = `${artifactsUrl}/private/runs/9/check-1.mp4`

const check = (screenshot: string | null, video: string | null) => ({
  title: 'The player jumps',
  steps: ['Press space'],
  expected: 'The player leaves the ground.',
  result: 'pass' as const,
  note: null,
  screenshot,
  video,
})

const guide: ValidationGuide = {
  preview: null,
  checks: [check(shot, clip), check(`${artifactsUrl}/private/runs/9/check-2.png`, null), check(null, null)],
}

const facts = (privateAttachments: boolean, chosen: ValidationGuide = guide): ReportFacts => ({
  item: { key: 'GAME-1', phase: 'validate', status: 'waiting_validation', waitReason: null } as WorkItemRow,
  phaseRuns: [],
  latest: {
    run: { role: 'Showcaser', part: null } as RunRow,
    contribution: { outcome: 'showcased', markdown: `Jumping works: ![jump](${shot})` } as ContributionRow,
  },
  findings: [],
  guide: chosen,
  split: null,
  publicUrl: 'https://loveseat.test',
  privateAttachments,
  artifactsUrl,
})

it('gives GitHub no attachment URL for a private Project, counting the captures and linking to Loveseat', () => {
  const report = reportComment(facts(true))

  expect(report).not.toContain(artifactsUrl)
  expect(report).toContain('Checked in captures.')
  expect(report).toContain('🔒 2 screenshots and 1 video, only [in Loveseat](https://loveseat.test/work-items/GAME-1).')
  expect(report).toContain('Jumping works: ![jump]((an attachment, in Loveseat))')
})

it('embeds the screenshots of a public Project and links its videos', () => {
  const shot = `${artifactsUrl}/runs/9/check-1.png`
  const clip = `${artifactsUrl}/runs/9/check-1.mp4`
  const report = reportComment(facts(false, { preview: null, checks: [check(shot, clip)] }))

  expect(report).toContain(`![Check 1: The player jumps](${shot})`)
  expect(report).toContain(`[▶️ Video: Check 1: The player jumps](${clip})`)
  expect(report).not.toContain('🔒')
})
