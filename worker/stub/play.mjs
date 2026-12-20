// What the stub's agent does in its Phase, read from what read_work_item says. The manager's tests play it too.
const fieldOf = (workItem, name) =>
  workItem.match(new RegExp(`\\*\\*${name}:\\*\\* ([^·\\n]+?)(?: ·|\\n|$)`))?.[1]?.trim()

const blockedOnce = "With LOVESEAT_STUB_BLOCK_LEAD=1, the Review's Lead blocks once."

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

/**
 * Returns `{ tool: 'ask', input }` or `{ tool: 'finish', input }` for the Run's Phase and step. In Showcase, `shown`
 * holds the screenshots and Preview the stub uploaded.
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
      return finish('planned')
    case 'implement':
      return finish('implemented', { pullRequest: Number(env.LOVESEAT_STUB_PR ?? 1) })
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
      return finish('showcased', { preview: shown.preview ?? null, checks: showcaseChecks(shown) })
    default:
      return finish('blocked', {}, `The stub doesn't know the ${phase}.`)
  }
}
