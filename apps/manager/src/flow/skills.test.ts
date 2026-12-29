import { expect, it } from 'vitest'
import { flowWithFakeExecutor, type Agent } from '../../tests/fakeExecutor.ts'
import { findRunRow, updateRun } from '../runs/store.ts'

type Flow = ReturnType<typeof flowWithFakeExecutor>

const agentsPath = '.agents/skills/release-notes/SKILL.md'
const claudePath = '.claude/skills/release-notes/SKILL.md'
const skillFile = (name = 'Release notes') => `---
name: ${name}
description: Writes the release notes of the next version from the merged pull requests.
allowed-tools: Bash
---

Read the merged pull requests and write the notes.
`

/** A Project whose main branch holds the release-notes skill at each path given. */
function withSkill(stubEnv: Record<string, string> = {}, paths = [agentsPath]) {
  const flow = flowWithFakeExecutor(stubEnv)
  for (const path of paths) flow.github.files.set(`octo-org/web:${path}`, skillFile())
  return flow
}

const statusesOf = (flow: Flow) =>
  flow
    .details()
    .phaseRuns.map(
      ({ phase, status, skippedReason }) => `${phase} ${status}${skippedReason ? `: ${skippedReason}` : ''}`,
    )

const reportOf = (flow: Flow) =>
  flow.github.comments.find((comment) => comment.body.startsWith('### Loveseat · WEB-1'))!.body

async function readByAgent(flow: Flow, runId: number) {
  updateRun(flow.db, runId, { status: 'running' })
  return flow.intake.readWorkItem(findRunRow(flow.db, runId)!)
}

async function failRun(flow: Flow, runId: number) {
  updateRun(flow.db, runId, { status: 'failed', error: 'It crashed.' })
  await flow.intake.hooks.ended(runId)
}

const finishingWith =
  (fields: unknown): Agent =>
  () => ({ tool: 'finish', input: { summary: 'Done.', outcome: 'implemented', fields } })

it('skips Triage, Spec and Plan of a skill Work Item and starts one Skill Runner, briefed with the skill', async () => {
  const flow = withSkill()
  await flow.label('skill:release-notes')

  expect(flow.details().workItem.kind).toBe('skill')
  expect(statusesOf(flow)).toEqual([
    'triage skipped: A skill Work Item runs its skill instead.',
    'spec skipped: A skill Work Item runs its skill instead.',
    'plan skipped: A skill Work Item runs its skill instead.',
    'implement running',
  ])
  const [runner] = flow.queued()
  expect(flow.queued()).toHaveLength(1)
  expect(runner).toMatchObject({ role: 'Skill Runner', level: 'hard', part: null })
  const skill = `## The skill

**Release notes**, at \`${agentsPath}\`: Writes the release notes of the next version from the merged pull requests.

The issue's description is the skill's input.

## The Implement

Run the skill that \`## The skill\` names`
  const workItem = await readByAgent(flow, runner.id)
  for (const text of [runner.prompt, workItem]) {
    expect(text).toContain(skill)
    expect(text).toContain('## The issue\n\nDark mode.')
  }
  expect(runner.prompt).toContain('so it has no Triage, Spec or Plan.')
  expect(workItem).toContain(
    '**Role:** Skill Runner · **Skill:** Release notes · **Review loop:** 0 · **Track:** skill run',
  )
})

it('finds a skill under .claude/skills, and prefers .agents/skills when both hold it', async () => {
  const onlyClaude = withSkill({}, [claudePath])
  await onlyClaude.label('skill:release-notes')
  const both = withSkill({}, [claudePath, agentsPath])
  await both.label('skill:release-notes')

  expect(onlyClaude.queued()[0].prompt).toContain(`at \`${claudePath}\``)
  expect(both.queued()[0].prompt).toContain(`at \`${agentsPath}\``)
})

it("reviews a skill's pull request, sends Findings back to the Skill Runner, and merges it on Accept", async () => {
  const flow = withSkill({ LOVESEAT_STUB_PR: '12' })
  await flow.label('skill:release-notes')

  const roles = await flow.play()

  expect(roles.filter((role) => role === 'Skill Runner')).toHaveLength(2)
  const implement = flow.details().phaseRuns.filter(({ phase }) => phase === 'implement')
  expect(implement.map(({ skill, loop }) => [skill, loop])).toEqual([
    ['Release notes', 0],
    ['Release notes', 1],
  ])
  const fixing = flow.details().runs.find(({ phaseRunId }) => phaseRunId === implement[1].id)!
  expect(fixing.prompt).toContain('### Finding 1')
  expect(flow.details().workItem).toMatchObject({ phase: 'validate', status: 'waiting_validation' })

  await flow.intake.accept(flow.found(), 'octo')

  expect(flow.github.merges).toMatchObject([{ number: 12 }])
  expect(flow.details().workItem).toMatchObject({ status: 'done', pullRequest: { merged: true } })
})

it('skips Review, Integrate and Showcase of a skill that changed nothing, and Accept ends it done', async () => {
  const flow = withSkill({ LOVESEAT_STUB_PR: 'none' })
  await flow.label('skill:release-notes')

  await flow.play()

  expect(statusesOf(flow).slice(3)).toEqual([
    'implement done',
    'review skipped: There is no pull request to review.',
    'integrate skipped: There is no pull request to integrate.',
    'showcase skipped: There is no pull request to show.',
    'validate waiting_validation',
  ])
  expect(flow.details().workItem.waitReason).toBe(
    "Validate the skill's work: Accept ends the Work Item done, or send it back with a note to run the skill again.",
  )

  await flow.intake.accept(flow.found(), 'octo')

  expect(flow.github.merges).toEqual([])
  expect(flow.details().workItem).toMatchObject({ status: 'done', pullRequest: null })
  expect(flow.details().phaseRuns.at(-1)).toMatchObject({ phase: 'validate', status: 'done', decidedBy: 'octo' })
})

it('runs the skill again with the note when a User sends its work back from Validate', async () => {
  const flow = withSkill({ LOVESEAT_STUB_PR: 'none' })
  await flow.label('skill:release-notes')
  await flow.play()

  await flow.intake.sendBack(flow.found(), 'Mention the new export.', 'octo')

  const [runner] = flow.queued()
  expect(runner).toMatchObject({ role: 'Skill Runner' })
  expect(runner.prompt).toContain('Mention the new export.\n\n— octo')
  expect(runner.prompt).toContain('## The skill')
})

it("refuses a skill's finish without a pullRequest, and with null once there is a pull request", async () => {
  const flow = withSkill({ LOVESEAT_STUB_PR: '12' })
  await flow.label('skill:release-notes')

  const [runner] = flow.queued()
  await expect(flow.playRun(runner, finishingWith({}))).rejects.toThrow('pullRequest')
  await flow.playRun(runner)
  while (flow.queued()[0].role !== 'Skill Runner') await flow.playRun(flow.queued()[0])

  await expect(flow.playRun(flow.queued()[0], finishingWith({ pullRequest: null }))).rejects.toThrow(
    'WEB-1 already has pull request #12: push to it and finish with its number.',
  )
})

it("still refuses a change's Implement that finishes without a pull request", async () => {
  const flow = flowWithFakeExecutor()
  await flow.label()
  await flow.playRun(flow.queued()[0])

  await expect(flow.playRun(flow.queued()[0], finishingWith({ pullRequest: null }))).rejects.toThrow('pullRequest')
})

type Broken = {
  labels: string[]
  file?: string | Error | null
  reason: string
  fix: (flow: Flow) => unknown
}

const relabel = (flow: Flow, from: string, to: string) => {
  flow.intake.issueUnlabeled('octo-org/web', from, 7)
  return flow.intake.issueLabeled('octo-org/web', to, { number: 7, title: 'Add a dark mode' })
}
const fileFixed = (flow: Flow) => void flow.github.files.set(`octo-org/web:${agentsPath}`, skillFile())

const broken: Record<string, Broken> = {
  'two skill: labels': {
    labels: ['skill:release-notes', 'skill:changelog'],
    reason: 'WEB-1 has several `skill:` labels (`skill:changelog`, `skill:release-notes`): keep one, then Retry.',
    fix: (flow) => flow.intake.issueUnlabeled('octo-org/web', 'skill:changelog', 7),
  },
  'a label that is no slug': {
    labels: ['skill:release_notes'],
    reason: 'The label `skill:release_notes` names no skill: use lowercase letters, digits and -.',
    fix: (flow) => relabel(flow, 'skill:release_notes', 'skill:release-notes'),
  },
  'no SKILL.md': {
    labels: ['skill:release-notes'],
    file: null,
    reason:
      'No skill `release-notes` on the main branch: Loveseat looked for `.agents/skills/release-notes/SKILL.md` and `.claude/skills/release-notes/SKILL.md`.',
    fix: fileFixed,
  },
  'a SKILL.md without a description': {
    labels: ['skill:release-notes'],
    file: '---\nname: Release notes\n---\n\nWrite them.\n',
    reason: '`.agents/skills/release-notes/SKILL.md`: description:',
    fix: fileFixed,
  },
  'GitHub down': {
    labels: ['skill:release-notes'],
    file: new Error('GitHub is down.'),
    reason: "GitHub couldn't be read to find skill `release-notes`: Retry.",
    fix: fileFixed,
  },
}

it.each(Object.entries(broken))(
  'fails Implement before any Run with %s, and Retry starts the Skill Runner once it is fixed',
  async (_, { labels, file, reason, fix }) => {
    const flow = withSkill()
    if (file === null) flow.github.files.clear()
    else if (file) flow.github.files.set(`octo-org/web:${agentsPath}`, file)
    await flow.label(...labels)

    expect(flow.queued()).toEqual([])
    const { workItem, runs } = flow.details()
    expect(runs).toEqual([])
    expect(workItem).toMatchObject({ phase: 'implement', status: 'failed' })
    expect(workItem.waitReason).toContain(reason)
    expect(reportOf(flow)).toContain(reason.replaceAll('|', '\\|'))

    await fix(flow)
    await flow.intake.retry(flow.found())

    expect(flow.queued()).toMatchObject([{ role: 'Skill Runner' }])
    expect(flow.details().phaseRuns.filter(({ phase }) => phase === 'implement')).toHaveLength(1)
  },
)

it('fails Implement when no skill: label is left, and runs once one is added again', async () => {
  const flow = withSkill()
  await flow.label('skill:release-notes')
  flow.intake.issueUnlabeled('octo-org/web', 'skill:release-notes', 7)

  await flow.intake.runAgain(flow.found(), 'implement')

  expect(flow.details().workItem).toMatchObject({
    status: 'failed',
    waitReason: 'WEB-1 has no `skill:` label: add one, then Retry.',
  })
  await flow.intake.issueLabeled('octo-org/web', 'skill:release-notes', { number: 7, title: 'Add a dark mode' })
  await flow.intake.retry(flow.found())
  expect(flow.queued()).toMatchObject([{ role: 'Skill Runner' }])
})

it('keeps the skill on Retry after its label changed, and resolves it afresh on a send-back', async () => {
  const flow = withSkill({ LOVESEAT_STUB_PR: 'none' })
  await flow.label('skill:release-notes')
  await relabel(flow, 'skill:release-notes', 'skill:changelog')
  await failRun(flow, flow.queued()[0].id)

  await flow.intake.retry(flow.found())
  expect(flow.queued()[0].prompt).toContain(`at \`${agentsPath}\``)

  await flow.play()
  await flow.intake.sendBack(flow.found(), 'Again.', 'octo')
  expect(flow.details().workItem.waitReason).toContain('No skill `changelog` on the main branch')
})

it('refuses Run again on Triage, Spec and Plan of a skill Work Item, and skips Review without a pull request', async () => {
  const flow = withSkill({ LOVESEAT_STUB_PR: 'none' })
  await flow.label('skill:release-notes')
  await flow.play()

  for (const phase of ['triage', 'spec', 'plan'] as const) {
    await expect(flow.intake.runAgain(flow.found(), phase)).rejects.toThrow(
      'WEB-1 runs a skill: it has no Triage, Spec or Plan.',
    )
  }
  expect(flow.details().workItem).toMatchObject({ phase: 'validate', status: 'waiting_validation' })

  await flow.intake.runAgain(flow.found(), 'review')

  expect(statusesOf(flow).slice(-4)).toEqual([
    'review skipped: There is no pull request to review.',
    'integrate skipped: There is no pull request to integrate.',
    'showcase skipped: There is no pull request to show.',
    'validate waiting_validation',
  ])
})

it('shapes the Skill Runner with a Persona', async () => {
  const flow = withSkill()
  await flow.label('skill:release-notes', 'persona:tech-writer')

  const [runner] = flow.queued()
  expect(runner).toMatchObject({ role: 'Skill Runner', persona: 'Tech Writer' })
  expect(runner.prompt).toContain('You bring the eye of a Tech Writer to this Run.')
  expect(runner.prompt).toContain('## The skill')
})

it('names the skill on the Implement line of the Report', async () => {
  const flow = withSkill({ LOVESEAT_STUB_PR: 'none' })
  flow.github.files.set(`octo-org/web:${agentsPath}`, skillFile('Release | notes'))
  await flow.label('skill:release-notes', 'persona:tech-writer')

  await flow.play()

  expect(reportOf(flow)).toContain('| Implement · skill Release \\| notes · Tech Writer | ✅ done |')
  expect(reportOf(flow)).toContain('| Spec | ⏭️ skipped: A skill Work Item runs its skill instead. |')
})
