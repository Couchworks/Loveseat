import type { Pattern } from '@loveseat/shared'
import { panel } from './panel.ts'
import { parts } from './parts.ts'
import type { PatternRunner } from './pattern.ts'
import { review } from './review.ts'
import { solo } from './solo.ts'

export const patternRunners: Record<Exclude<Pattern, 'human'>, PatternRunner> = { solo, panel, review, parts }
