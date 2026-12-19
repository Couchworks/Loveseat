// What the stub's agent does in its Phase, read from what read_work_item says. The manager's tests play it too.
const fieldOf = (workItem, name) =>
  workItem.match(new RegExp(`\\*\\*${name}:\\*\\* ([^·\\n]+?)(?: ·|\\n|$)`))?.[1]?.trim()

const undecidedFindings = (workItem) =>
  [...workItem.matchAll(/### Finding (\d+) \(loop \d+[^\n]*\n\nRaised by[^\n]*\*\*Decision:\*\* undecided/g)].map(
    (match) => Number(match[1]),
  )

/** Returns `{ tool: 'ask', input }` or `{ tool: 'finish', input }` for the Run's Phase and step. */
export function playOf(workItem, env = {}) {
  const phase = fieldOf(workItem, 'Phase')
  const step = fieldOf(workItem, 'Step')
  const role = fieldOf(workItem, 'Role')
  const loop = Number(fieldOf(workItem, 'Review loop') ?? 0)
  const finish = (outcome, fields = {}, note = '') => ({
    tool: 'finish',
    input: {
      summary: `The stub of Claude Code played the ${role} in the ${phase}.${note ? ` ${note}` : ''}\n\nNo code was changed: this Run played back a recorded transcript.`,
      outcome,
      fields,
    },
  })

  if (env.SOFA_STUB_ASK === '1' && phase === 'spec' && step === 'lead' && !workItem.includes('**Answer from')) {
    return { tool: 'ask', input: { question: 'The stub wonders: should the change also cover the mobile layout?' } }
  }
  switch (phase) {
    case 'triage': {
      const track = env.SOFA_STUB_TRACK === 'full' ? 'full' : 'small'
      return finish('triaged', { track }, `It picked the ${track} Track.`)
    }
    case 'spec':
      return finish('specified')
    case 'plan':
      return finish('planned')
    case 'implement':
      return finish('implemented', { pullRequest: Number(env.SOFA_STUB_PR ?? 1) })
    case 'review':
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
    default:
      return finish('blocked', {}, `The stub doesn't know the ${phase}.`)
  }
}
