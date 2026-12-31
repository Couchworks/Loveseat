// What the stub's agent does in its Phase, read from what read_work_item says. The manager's tests play it too.
const fieldOf = (workItem, name) =>
  workItem.match(new RegExp(`\\*\\*${name}:\\*\\* ([^·\\n]+?)(?: ·|\\n|$)`))?.[1]?.trim()

/** read_work_item's Preview section says so when the Project shows captures rather than a Preview. */
export const showsCaptures = (workItem) => workItem.includes('**Captures:**')

/** With LOVESEAT_STUB_PR=none, Implement changes nothing, as a skill that only reports does. */
const pullRequestOf = (env) => (env.LOVESEAT_STUB_PR === 'none' ? null : Number(env.LOVESEAT_STUB_PR ?? 1))

const blockedOnce = "With LOVESEAT_STUB_BLOCK_LEAD=1, the Review's Lead blocks once."

/** With LOVESEAT_STUB_PARTS=n (2 to 5), the Plan's Lead splits Implement: the last Part builds on all the others. */
function stubParts(count) {
  const length = Math.min(Math.max(count, 2), 5)
  return Array.from({ length }, (_, at) => ({
    title: `Stub Part ${at + 1}`,
    scope: `What Part ${at + 1} of the stub builds.`,
    dependsOn: at === length - 1 ? Array.from({ length: at }, (_, before) => before + 1) : [],
  }))
}

const undecidedFindings = (workItem) =>
  [...workItem.matchAll(/### Finding (\d+) \(loop \d+[^\n]*\n\nRaised by[^\n]*\*\*Decision:\*\* undecided/g)].map(
    (match) => Number(match[1]),
  )

const showcaseChecks = ({ screenshots = [], preview = null }) => [
  {
    title: 'The change shows in the Preview',
    steps: ['Open the Preview', 'Look at the first page'],
    expected: 'The page shows what the Request asks for.',
    screenshot: screenshots[0] ?? null,
    result: preview ? 'pass' : 'not_checked',
    note: preview ? 'The stub saw its own page.' : 'There was no Preview, so the screenshot is a fixture.',
  },
  {
    title: 'Nothing else changed',
    steps: ['Open the Preview', 'Click through the other pages'],
    expected: 'Every other page looks as before.',
    screenshot: screenshots[1] ?? null,
    result: 'not_checked',
    note: 'The stub checks nothing for real.',
  },
]

/** A captures Showcase: no Preview, a screenshot and a video of check 1, and nothing that shows check 2. */
const captureChecks = ({ screenshots = [], videos = [] }) => [
  {
    title: 'The change shows in the captures',
    steps: ['Start the software', 'Look at its first screen'],
    expected: 'The screen shows what the Request asks for.',
    screenshot: screenshots[0] ?? null,
    video: videos[0] ?? null,
    result: screenshots[0] ? 'pass' : 'not_checked',
    note: screenshots[0] ? 'The stub looked at its own screenshot.' : 'The stub made no screenshot.',
  },
  {
    title: 'Nothing else changed',
    steps: ['Go through the other screens'],
    expected: 'Every other screen looks as before.',
    screenshot: null,
    video: null,
    result: 'not_checked',
    note: 'No capture shows the other screens.',
  },
]

/**
 * Returns `{ tool: 'ask', input }` or `{ tool: 'finish', input }` for the Run's Phase and step. In Showcase, `shown`
 * holds the screenshots, videos and Preview the stub uploaded, and whether it made captures instead of a Preview.
 */
export function playOf(workItem, env = {}, shown = {}) {
  const phase = fieldOf(workItem, 'Phase')
  const step = fieldOf(workItem, 'Step')
  const role = fieldOf(workItem, 'Role')
  const loop = Number(fieldOf(workItem, 'Review loop') ?? 0)
  const finish = (outcome, fields = {}, note = '') => ({
    tool: 'finish',
    input: {
      summary: `The stub of ${env.LOVESEAT_VENDOR === 'codex' ? 'Codex' : 'Claude Code'} played the ${role} in the ${phase}.${note ? ` ${note}` : ''}\n\nNo code was changed: this Run played back a recorded transcript.`,
      outcome,
      fields,
    },
  })

  if (env.LOVESEAT_STUB_ASK === '1' && phase === 'spec' && step === 'lead' && !workItem.includes('**Answer from')) {
    return { tool: 'ask', input: { question: 'The stub wonders: should the change also cover the mobile layout?' } }
  }
  switch (phase) {
    case 'triage': {
      const track = env.LOVESEAT_STUB_TRACK === 'full' ? 'full' : 'small'
      return finish('triaged', { track }, `It picked the ${track} Track.`)
    }
    case 'spec':
      return finish('specified')
    case 'plan':
      if (env.LOVESEAT_STUB_PARTS && step === 'lead') {
        const parts = stubParts(Number(env.LOVESEAT_STUB_PARTS))
        return finish('planned', { parts }, `It split Implement into ${parts.length} Parts.`)
      }
      return finish('planned')
    case 'implement':
      if (step === 'panel') return finish('implemented', {}, `It built Part ${fieldOf(workItem, 'Part')}.`)
      return finish('implemented', { pullRequest: pullRequestOf(env) })
    case 'review':
      if (env.LOVESEAT_STUB_BLOCK_LEAD === '1' && step === 'lead' && loop === 0 && !workItem.includes(blockedOnce)) {
        return finish('blocked', {}, blockedOnce)
      }
      if (step === 'panel') {
        const finding = { title: `The ${role} wants a test`, body: 'Nothing tests the change.', severity: 'medium' }
        return finish('reviewed', { findings: [{ ...finding, file: 'README.md', line: 1 }] })
      }
      return finish('triaged', {
        decisions: undecidedFindings(workItem).map((finding) => ({
          finding,
          decision: loop === 0 ? 'fix' : 'dismiss',
          reason: loop === 0 ? 'The first loop fixes it.' : 'Fixed well enough in the loop before.',
        })),
      })
    case 'integrate':
      return finish('integrated')
    case 'showcase':
      if (shown.captures) return finish('showcased', { preview: null, checks: captureChecks(shown) })
      return finish('showcased', { preview: shown.preview ?? null, checks: showcaseChecks(shown) })
    default:
      return finish('blocked', {}, `The stub doesn't know the ${phase}.`)
  }
}
