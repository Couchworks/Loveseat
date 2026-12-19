import type { Pattern } from '@sofa-lite/shared'
import { panel } from './panel.ts'
import type { PatternRunner } from './pattern.ts'
import { review } from './review.ts'
import { solo } from './solo.ts'

export const patternRunners: Record<Exclude<Pattern, 'human'>, PatternRunner> = { solo, panel, review }
