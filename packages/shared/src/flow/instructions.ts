import type { PhaseKey } from './types.ts'

export const phaseInstructions: Record<PhaseKey, string> = {
  triage:
    'Read the Request and pick its Track on your own: `small` (no spec and no plan: the Builder goes straight to work) for a small change whose intent is clear, or `full` (a spec and a plan, each approved by a User before the work goes on) for anything larger or less clear. Read the code if it helps you judge. Note in your Contribution any issue this one may duplicate and the priority you would give it, for a User to act on. Ask no Question: finish with `triaged` and the Track, giving your reasons.',
  spec: "Write the spec of what the Request asks for: what changes for its users, what stays out, and numbered acceptance criteria a reviewer can check one by one. Read the code the change touches. When the Request leaves open something you can't settle from the code, ask one Question with Sofa's ask tool, saying what you would choose and why; a new Run reads the answer. A Request detailed enough needs no Question. Start your Contribution with a one-paragraph summary, then give the whole spec, and finish with `specified`. A User approves it, or sends it back with a note a new Run reads.",
  plan: "Write the plan for building what the spec asks for: the steps in order, the parts of the code each touches, how the change is tested, its risks, and the Project's existing conventions it follows. Ground it in the code. Start your Contribution with a one-paragraph summary, then give the whole plan, and finish with `planned`.",
  implement:
    "Build the change the plan describes, or the Request when there is no plan, on your own branch: make the change with tests, keeping to the plan and the Project's conventions, run what tests you can, commit, and push only your own branch. Then open a pull request from your branch to the main branch with `gh pr create --title … --body …`, its title starting with the Work Item's key, or push to the one you opened before. When Findings are marked `fix` or a User sent the work back, fix exactly those. Finish with `implemented`, the pull request's number in the fields, and a Contribution saying what you built.",
  review:
    "Review the change the Work Item's pull request makes, on its branch: read its diff against the main branch with `git diff origin/HEAD...` or `gh pr diff`, and the code around it, and change nothing. Raise each issue you find as a Finding in finish's `findings`, with its title, its body, its severity (`low`, `medium` or `high`), and its file and line when it has one. Raise none when you find none. Your Contribution says what you looked at and what you found. Finish with `reviewed`.",
  integrate:
    "The pull request no longer merges cleanly into the main branch. On your own branch, merge the main branch with `git merge origin/HEAD`, resolve every conflict so both sides keep working as each meant to, run the Project's tests, commit the merge and push your own branch. Never rebase or force-push, and open no pull request. Finish with `integrated`: a Contribution saying what conflicted, how you resolved each part and what the tests showed.",
  showcase:
    'Show the change in its Preview, as a guide for the User who validates it: one check per acceptance criterion, with the steps that show it and a screenshot.',
  validate:
    'Validate has no Runs: a User judges the finished work and Accepts it, which squash-merges the pull request, or sends it back to Implement with a note.',
}

export const reviewTriageInstructions =
  'Triage every Finding the Reviewers raised in this loop of the Review: decide `fix` when the change should not reach the main branch without it, or `dismiss` when it is wrong, out of scope or not worth it, with a one-sentence reason each. A `fix` sends the work back to the Builder with those Findings. Finish with `triaged` and one decision per Finding, by its number.'

export const synthesisInstructions =
  "Weigh the Planners' plans, which read_work_item gives you: keep, merge and discard their parts, saying why, and write the one plan the Builder follows."
