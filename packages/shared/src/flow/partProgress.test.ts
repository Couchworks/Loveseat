import { expect, it } from 'vitest'
import { partProgressOf, readyParts, type PartRun } from './partProgress.ts'
import type { Part } from './parts.ts'

const part = (number: number, dependsOn: number[] = []): Part => ({
  number,
  title: `Part ${number}`,
  scope: 'Its scope.',
  dependsOn,
  branch: `loveseat/WEB-1-plan-3-part-${number}`,
})

let nextId = 1
const run = (partNumber: number | null, status: PartRun['status'], outcome: string | null = null): PartRun => ({
  id: nextId++,
  part: partNumber,
  step: partNumber === null ? 'lead' : 'panel',
  status,
  outcome,
})

it("tells each Part's status from its latest Run, and which Parts may start", () => {
  const parts = [part(1), part(2), part(3), part(4), part(5), part(6), part(7, [1, 2]), part(8, [1]), part(9, [6])]
  const runs = [
    run(1, 'failed'),
    run(1, 'succeeded', 'implemented'),
    run(2, 'running'),
    run(3, 'queued'),
    run(4, 'succeeded', 'blocked'),
    run(5, 'failed'),
    run(6, 'cancelled'),
  ]

  const progress = partProgressOf(parts, runs)

  expect(progress.parts.map(({ part, status, waitingFor }) => [part.number, status, waitingFor])).toEqual([
    [1, 'done', []],
    [2, 'running', []],
    [3, 'queued', []],
    [4, 'blocked', []],
    [5, 'failed', []],
    [6, 'stopped', []],
    [7, 'waiting', [2]],
    [8, 'not_started', []],
    [9, 'waiting', [6]],
  ])
  expect(progress.parts[0].runIds).toEqual([runs[0].id, runs[1].id])
  expect(progress.integrator).toEqual({ status: 'waiting', runId: null })
  expect(readyParts(progress).map((one) => one.number)).toEqual([4, 5, 6, 8])

  const asking = run(null, 'succeeded')
  expect(partProgressOf(parts, [...runs, asking]).integrator).toEqual({ status: 'asked', runId: asking.id })

  const integrator = run(null, 'succeeded', 'implemented')
  expect(partProgressOf(parts, [...runs, integrator]).integrator).toEqual({ status: 'done', runId: integrator.id })
})
