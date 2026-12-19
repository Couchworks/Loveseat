import { blocked, contractOf, type Phase, type Step } from '@sofa-lite/shared'

/** The exact `finish` this Run must call, for its brief and for read_work_item. */
export function finishContractText(phase: Phase, step: Step) {
  const contract = contractOf(phase, step)
  if (!contract) return 'This Run has no finish.'
  const outcomes = contract.outcomes.map((outcome) => `\`${outcome}\``).join(' or ')
  const fields = JSON.stringify(contract.example)
  const ask =
    phase.mayAsk && step === 'lead'
      ? "If you can't go on without a User's answer, call Sofa's ask tool instead, once, and stop: a new Run reads the answer."
      : "This Run can't ask a Question: when you are stuck, finish `blocked` and say why."
  return `Call Sofa's finish tool once, last, with:
- \`summary\`: your Contribution in Markdown: what you did, why, and what is left.
- \`outcome\`: ${outcomes} when your part is done, or \`${blocked}\` when you can't do it (then \`fields\` may be empty).
- \`fields\`: ${fields === '{}' ? '`{}`' : `an object like \`${fields}\``}.

Sofa checks the outcome and the fields; when they don't fit, finish answers with the problem and you call it again. ${ask}`
}
