# Personas

## Summary

A Persona is a named area of expertise, such as UX Engineer, QA Tester or Security Engineer, with its own instructions. A `persona:<slug>` label on the issue brings that Persona into a Work Item's Flow. In a Phase run by one Agent (Spec, Implement, Integrate, Showcase), the Persona shapes that Agent's work. In a Phase with a Panel (Plan, Review), it joins the Panel as one more Agent. Loveseat ships a set of Personas, and a repository can add or replace them with `.loveseat/personas/*.md`. Without such a label, the Flow runs as it does today.

## Concepts

- **Persona**: a slug, a name, the Phases it applies to, an optional Level and its instructions. It is prompt text only, so it works the same on Claude Code and Codex Runners.
- **Built-in Persona**: a Persona that ships with Loveseat, defined in `packages/shared/src/flow/personas/`.
- **Repository Persona**: a Persona defined in `.loveseat/personas/<slug>.md` on the repository's main branch. A Repository Persona with the same slug as a Built-in one replaces it for that repository.
- **Shaping** (Spec, Implement, Integrate, Showcase): the Phase's own Agent keeps its role, name and finish contract. Its brief gains the Persona's instructions, and the Persona's Level (if it has one) replaces the Agent's.
- **Joining** (Plan, Review): the Persona runs as one more Panel Agent, named after the Persona, next to the existing Planners or Reviewers. It has the Panel's finish contract, and the Lead weighs or triages its Contribution like the others'. The Lead itself is not shaped.

Triage and Validate take no Persona. Triage runs before any Persona would apply, and Validate has no Runs.

## Persona file format

```md
---
name: UX Engineer
phases: [plan, implement, review, showcase]
level: hard
---

You care about what people using the software see and do: every state (empty, loading, failed),
keyboard and screen-reader use, clear wording, and flows that need no explanation.

## Review

Raise a Finding for each state the change leaves unhandled and each control that can't be reached by keyboard.

## Showcase

Add a check for each empty, loading and failed state the change touches, with its screenshot.
```

- The slug is the file name without `.md`: lowercase letters, digits and `-`.
- `name` is required: up to 40 letters, digits, spaces and `-`, `/`, `&`. It must be unique within the catalogue and must not clash with an existing Agent name (`Builder`, `Lead`, `Correctness Reviewer` and so on).
- `phases` is required: one or more of `spec`, `plan`, `implement`, `review`, `integrate`, `showcase`.
- `level` is optional: `easy`, `medium` or `hard`. If it's left out, a Shaping Persona keeps the Agent's Level and a Joining Persona runs at `medium`.
- The body before the first `## ` heading is the Persona's general instructions, and every brief that uses the Persona includes them. A `## <Phase name>` section adds instructions for that Phase only. Sections for Phases not listed in `phases` are an error.
- A file is at most 8 KB.
- A shared zod schema validates the frontmatter. An invalid file is left out of the catalogue, and the Project page shows why.

## Choosing a Persona

1. Loveseat keeps every label of the issue on the Work Item. It reads them all when the Work Item is created. After that, `issues.labeled` and `issues.unlabeled` add or remove only the label they name, subject to the same write-access check as today's events, because the payload also carries labels set by people without write access.
2. When a Phase that takes Personas starts, Loveseat builds the Project's catalogue: the Built-in Personas, with the Repository Personas read from the main branch on top. It asks GitHub only when the Work Item has a `persona:` label. When GitHub can't be reached within 10 seconds, it uses the Built-in Personas alone, and the Report says so.
3. A Persona matches the Phase if the Phase is in its `phases` and the Work Item has the label `persona:<slug>`, matched case-insensitively. The label is the only trigger: generic labels such as `ui` or `security` never switch a Persona on.
4. At most one Persona applies to each Phase. If several match, the lowest slug alphabetically wins, and the Report says which Personas were passed over. Different Phases may use different Personas: with `persona:ui-designer` and `persona:qa-tester`, Implement uses UI Designer (QA Tester doesn't apply to it), while Review and Showcase use QA Tester.
5. A `persona:<slug>` label naming no Persona in the catalogue is ignored, and the Report says so.
6. If no Persona matches, the Phase runs as it does today.

Reading from GitHub makes starting a Phase wait. The Work Item is marked running before the wait, so a second Approve is refused. After it, the start is dropped if the Work Item was closed or another attempt began meanwhile.

The chosen Persona, as the full definition that was resolved, is saved on the Phase's attempt (`phase_runs.persona`), the same way Parts are saved. Retrying a failed attempt reuses it, even if the labels or files have changed since. A new attempt (Run again, a Review loop, a send-back from Validate) resolves the Persona again from the current labels and files. Adding a label halfway through the Flow therefore affects the Phases that start afterwards.

In a split Implement, the Persona shapes every Part's Builder, but not the Integrator that merges the Parts.

## Brief

The brief puts the Persona after `## Your role`:

```
## Your expertise

You bring the eye of a UX Engineer to this Run. <general instructions>

<the section for this Phase, if any>
```

A Joining Persona has no Agent instructions of its own. Its `## Your role` is the Phase's usual Panel role ("You review the change…" or "You plan…"), followed by `## Your expertise`. `read_work_item` gives the Persona as a field of its own, apart from `Role`, which the stub worker parses.

## What Users see

- **Run**: Runs get a `persona` column (the Persona's name, or null). The Run page and the Runs table show it next to the role. A shaped Agent shows as "Builder · UX Engineer". A Joining Persona's role is the Persona's name.
- **Work Item**: the Overview timeline shows the Persona on each Phase that used one.
- **Report**: each Phase line in the issue comment names its Persona.
- **Project page**: a Personas section lists the catalogue: each Persona's name, its Phases, the label that triggers it (`persona:<slug>`), whether it's Built-in or from the repository, and any invalid repository files with their error.
- **Sample build**: the sample data includes a Work Item whose Implement is shaped by UI Designer and whose Review includes a QA Tester, and the Project page lists the Personas.

## Built-in Personas

| Slug                       | Name                     | Phases                            | Level  |
| -------------------------- | ------------------------ | --------------------------------- | ------ |
| `ux-engineer`              | UX Engineer              | plan, implement, review, showcase | —      |
| `ui-designer`              | UI Designer              | implement, review, showcase       | —      |
| `qa-tester`                | QA Tester                | review, showcase                  | —      |
| `security-engineer`        | Security Engineer        | plan, implement, review           | `hard` |
| `accessibility-specialist` | Accessibility Specialist | implement, review, showcase       | —      |
| `performance-engineer`     | Performance Engineer     | plan, implement, review           | —      |
| `backend-engineer`         | Backend Engineer         | spec, plan, implement, review     | —      |
| `tech-writer`              | Tech Writer              | spec, implement, review, showcase | —      |

Their instructions are written during implementation in the voice of the existing Agents: short, about what to care about and what to raise, never repeating the Phase's own instructions.

## API and storage

- `packages/shared`: the `Persona` type, `personaFileSchema`, the Built-in catalogue, and a pure `choosePersona(catalogue, labels, phase)` that applies the rules above.
- Database: `work_items.labels` (JSON `string[]`), `phase_runs.persona` (JSON `Persona | null`), `phase_runs.persona_note` (text: what the Report says about Personas passed over, unknown or unread) and `runs.persona` (text). One migration.
- GitHub client: a way to list and read `.loveseat/personas/*.md` on the default branch (and the in-memory fake to match). A missing folder means there are no Repository Personas, not an error.
- `GET /api/projects/:key/personas` returns the catalogue and the invalid files, and is added to `ApiRoutes`.
- `phaseOfRun` takes the attempt's Persona into account: for a Joining Persona it adds a Panel Agent, and for a Shaping Persona it changes the Agent's Level. `briefOf` adds the expertise section.

## Acceptance criteria

1. A Work Item with no `persona:` label runs every Phase, brief and Run exactly as it does today.
2. An issue labelled `persona:ui-designer` runs Implement with the Builder's brief containing UI Designer's general instructions and its Implement section. The Run shows "Builder · UI Designer".
3. An issue labelled `persona:qa-tester` runs Review with three Reviewers (Correctness, Standards and QA Tester). The Lead triages QA Tester's Findings with the others.
4. A Persona with `level: hard` that shapes an Agent of Level `medium` makes that Run use the vendor's `hard` model and effort.
5. An issue labelled `ui` or `security`, with no `persona:` label, runs as it does today. With both `persona:ux-engineer` and `persona:ui-designer`, Phases that both apply to use UI Designer, and the Report names UX Engineer as passed over.
6. A repository's `.loveseat/personas/ui-designer.md` replaces the Built-in UI Designer for that repository's Work Items. A new `.loveseat/personas/game-designer.md` with `phases: [review]` can be triggered with `persona:game-designer`.
7. An invalid Persona file is left out of the catalogue, is listed with its error on the Project page, and doesn't fail the Phase. A `persona:<slug>` label naming no Persona is ignored, and the Report says so.
8. Retrying a failed Phase reuses the Persona chosen when it started, even after the label was removed. Run again resolves it afresh.
9. Labels added or removed on the issue after the Work Item was created affect the Phases that start afterwards.
10. In a split Implement, every Part's Builder is shaped, and the Integrator isn't.
11. The Report, the Work Item's timeline and the Runs table show which Persona each Phase and Run used.
12. When GitHub can't be reached as a Phase starts, the Phase runs with the Built-in Personas, and the Report says so.
13. Closing the issue or approving twice while a Phase start waits on GitHub neither revives the Work Item nor starts the Phase twice.
14. The sample build shows Personas on the Project page, a Work Item and its Runs.

## Out of scope

- Combining several Personas in one Phase.
- Triage choosing Personas when no label does.
- Editing Personas in the web app.
- Personas with their own tools, for example the browser tools for a UI Designer in Implement.
- Different Personas for different Parts of a split Implement.
- Shaping the Review's Lead, or the Plan's Lead when it combines the plans.

## Open points

- Repository Personas are read from the main branch, not the Work Item's branch, so a change can't bring its own Persona with it, and a new Persona only takes effect once it is merged. Accepted as is.
