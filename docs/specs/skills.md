# Skill runs

## Summary

A **skill Work Item** runs one of the repository's own Agent Skills instead of a designed change. An issue gets the Project's label and a `skill:<slug>` label, and its description is the skill's input. The Work Item then skips Triage, Spec and Plan. Its Implement attempt is played by a **Skill Runner**, whose brief points at the skill's `SKILL.md` (`.agents/skills/<slug>/` or `.claude/skills/<slug>/` on the main branch), so it works the same on Claude Code and Codex. If the skill opened a pull request, the rest of the Flow runs as for any change: Review with its fix loops, Integrate, Showcase, Validate. If it changed nothing, for example it wrote a report into its Contribution, Review, Integrate and Showcase are skipped, and Validate's Accept ends the Work Item done without merging. Work Items without a `skill:` label run exactly as before.

## Concepts

- **Skill**: an Agent Skill in the repository: a folder `<slug>/` holding `SKILL.md` (YAML frontmatter with `name` and `description`, then the instructions), plus any scripts or references it names. Loveseat looks for it on the main branch at `.agents/skills/<slug>/SKILL.md`, then at `.claude/skills/<slug>/SKILL.md`. The first file found is the one used, even when it is invalid: the Project page and the Run always agree on which file that is.
- **Skill label**: `skill:<slug>`, matched case-insensitively. The slug is lowercase letters, digits and `-`; any other slug is refused before a path is built from it.
- **Skill Work Item**: a Work Item whose issue had at least one `skill:` label when Loveseat created it, stored as `kind: 'skill'`. Every other Work Item is `kind: 'change'`.
- **Skill Runner**: the Agent of a skill Work Item's Implement, Level `hard` like the Builder. It runs one of the Project's own skills on the Request, doing what the skill says and nothing more, keeping to the Project's conventions.

## SKILL.md

```md
---
name: Release notes
description: Writes the release notes for a version from its merged pull requests.
---

Read the merged pull requests since the last tag, group them by audience, ...
```

`name` (at most 64 characters) and `description` (at most 1024) are required. Other keys, such as `allowed-tools` or `license`, are allowed and ignored.

## Behaviour

### Creating a skill Work Item

1. When a Work Item is created, it is `kind: 'skill'` if any of the issue's labels starts with `skill:`. Adding a `skill:` label later doesn't turn an existing Work Item into a skill Work Item, so the label must be on the issue before, or together with, the Project's label.
2. Triage, Spec and Plan are each recorded as skipped with "A skill Work Item runs its skill instead.", and the Flow goes on to Implement at once. The Track stays null.

### Starting the skill's Implement attempt

3. When an Implement attempt of a skill Work Item starts, Loveseat resolves the skill from the Work Item's current labels: exactly one `skill:` label with a valid slug, whose `SKILL.md` it reads from the main branch within 10 seconds, with a valid frontmatter.
4. If that fails, the attempt fails before any Run is queued, and the reason says what to fix:
   - no `skill:` label left: "LOVE-n has no `skill:` label: add one, then Retry.";
   - several: "LOVE-n has several `skill:` labels (`skill:a`, `skill:b`): keep one, then Retry.";
   - a slug that can't be a skill: "The label `skill:…` names no skill: use lowercase letters, digits and -.";
   - not found: "No skill `x` on the main branch: Loveseat looked for `.agents/skills/x/SKILL.md` and `.claude/skills/x/SKILL.md`.";
   - invalid frontmatter: `` `<path>`: <problem> ``;
   - GitHub unreachable: "GitHub couldn't be read to find skill `x`: Retry."

   Retry resolves the skill again.

5. The resolved skill (`{ slug, name, description, path }`) is saved on the attempt. Retrying an attempt whose Runs had already started reuses it; a new attempt (a Review fix loop, a send-back, Run again) resolves it again.

### The skill's Run

6. The Implement attempt runs one Skill Runner, never split into Parts.
7. Its brief and `read_work_item` show **Role:** Skill Runner and **Skill:** `<name>`, plus a `## The skill` section with the skill's name, description and path. The Skill Runner reads that `SKILL.md` and follows it, with the files in its folder that it names, taking the issue as the skill's input:
   - when the skill changes the repository, it pushes only the Work Item's branch, opens (or pushes to) a pull request whose title starts with the Work Item's key, and finishes `implemented` with its number;
   - when the skill changes nothing, it puts what the skill produced in its Contribution, with attachments for any files, and finishes `implemented` with `pullRequest: null`;
   - when Findings are marked `fix` or a User sent the work back, it fixes exactly those, keeping to the skill.
8. Finish contract: outcome `implemented` (or `blocked`), fields `{ pullRequest: positive int | null }`, required. A number is stored as the Work Item's pull request. `null` is refused once the Work Item has a pull request ("LOVE-n already has pull request #n: push to it and finish with its number."), so a later attempt can't report "nothing changed" while Review and Accept act on the earlier pull request.
9. A `persona:` label shapes the Skill Runner as it shapes a Builder: the Run reads "Skill Runner · Tech Writer".

### After the skill's Run

10. **With a pull request**, Review, its loops (back to the Skill Runner), Integrate, Showcase and Validate run as for any Work Item, and Accept squash-merges.
11. **Without a pull request**, Review, Integrate and Showcase are skipped with "There is no pull request to review." / "…to integrate." / "…to show.", even for Run again. Validate waits with "Validate the skill's work: Accept ends the Work Item done, or send it back with a note to run the skill again." Accept ends the Work Item done without calling GitHub. A `change` Work Item without a pull request is still refused.
12. Send back from Validate, or from a failed Phase past Implement, starts a new Skill Runner attempt with the note.
13. Run again on Triage, Spec or Plan of a skill Work Item is refused ("LOVE-n runs a skill: it has no Triage, Spec or Plan."), and the web doesn't offer it there.

## What Users see

- **Work Item page**: the header shows "Skill run" where it shows the Track. The Implement attempt shows the skill's name as a badge. Triage, Spec and Plan show as skipped with their reason, and the Spec and Plan tabs say a skill Work Item has none. Without a pull request, the Pull request tab says the skill changed nothing and points at the Skill Runner's Contribution, and Validate's button reads "Accept".
- **Inbox**: a skill run without a pull request says "Review, Integrate and Showcase were skipped: there is no pull request." above the Skill Runner's Contribution.
- **Report**: the Implement line names the skill (`Implement · skill Release notes`).
- **Project page**: a Skills section lists the skills on the main branch with their name, description, label and path. A folder whose `SKILL.md` is invalid, or whose name can't be a label, is listed with its problem. A folder without `SKILL.md` is ignored, a slug in both roots lists only the `.agents/skills` one, and a repository without skill folders shows an empty section.

## API and storage

- `work_items.kind` (`'change' | 'skill'`, default `'change'`) and `phase_runs.skill` (the resolved `Skill`, JSON).
- `GET /api/projects/:key/skills` answers `{ skills, invalid: { path, problem }[], repositoryRead }`.
- The shared model lives in `packages/shared/src/flow/skills/`; the manager's reading of skills in `apps/manager/src/skills/`.

## Out of scope

- Turning an existing Work Item into a skill Work Item, or back.
- Skills defined in Loveseat itself, or edited in the web app.
- Several skills in one Work Item, or a skill in a Phase other than Implement.
- Honouring a skill's frontmatter options beyond `name` and `description`.
- Closing the issue when a skill Work Item without a pull request is accepted.
