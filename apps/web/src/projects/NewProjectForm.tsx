import { isKnownPublic, projectPreviews, type Project, type ProjectPreviews } from '@loveseat/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { CheckboxField } from '@/components/CheckboxField'
import { Dropdown } from '@/components/Dropdown'
import { Field } from '@/components/Field'
import { Loading } from '@/components/Loading'
import { Problem } from '@/components/Problem'
import { SearchableDropdown } from '@/components/SearchableDropdown'
import { Button } from '@/components/ui/Button'
import { api } from '@/lib/api'
import { privateAttachmentsHint, projectPreviewsNames } from '@/lib/flowWords'
import { githubQuery, githubReposQuery, projectsQuery } from '@/lib/projectQueries'
import { runnersQuery } from '@/lib/runnerQueries'
import { PreviewsHint } from '@/projects/PreviewsHint'
import { PrivateFilesHint } from '@/projects/PrivateFilesHint'
import { RepoProjectsHint } from '@/projects/RepoProjectsHint'
import { projectsOfRepo, repoGroups } from '@/projects/repoGroups'

const noRunner = 'none'
const repoHintId = 'project-repo-hint'
const previewsHintId = 'project-previews-hint'

const keyFrom = (repo: string) =>
  (repo.split('/')[1] ?? '')
    .replace(/[^a-z0-9]/gi, '')
    .toUpperCase()
    .slice(0, 4)

export function NewProjectForm({ onCreated }: { onCreated: (project: Project) => void }) {
  const queryClient = useQueryClient()
  // Shows the stored repos at once while GitHub is read for any the webhooks missed.
  const storedGitHub = () => queryClient.getQueryData(githubQuery.queryKey)
  const github = useQuery({ ...githubReposQuery, placeholderData: storedGitHub })
  // Placeholder data is dropped once the refresh fails, so fall back to the stored list by hand.
  const installations = (github.data ?? storedGitHub())?.installations ?? []
  const projects = useQuery(projectsQuery).data?.projects ?? []
  const groups = repoGroups(installations, projects)
  const installed = installations.flatMap((installation) => installation.repos)
  const repos = groups.flatMap((group) => group.options.map((option) => option.value))
  const runners = useQuery(runnersQuery).data?.runners ?? []
  const [repo, setRepo] = useState('')
  const [key, setKey] = useState('')
  const [name, setName] = useState('')
  const [label, setLabel] = useState('loveseat')
  const [runnerId, setRunnerId] = useState('')
  const [previews, setPreviews] = useState<ProjectPreviews>('build')
  const [privateChoice, setPrivateChoice] = useState<boolean | null>(null)
  const [privateFiles, setPrivateFiles] = useState(false)
  // The refresh can archive the repo picked from the stored list.
  const chosenRepo = repos.includes(repo) ? repo : (repos[0] ?? '')
  const chosenRunner = runnerId || String(runners[0]?.id ?? noRunner)
  const chosenRepoProjects = projectsOfRepo(projects, chosenRepo)
  const installation = installations.find((each) => each.repos.includes(chosenRepo))
  const knownPublic = installation ? isKnownPublic(installation, chosenRepo) : false
  // Follows the repo until the User picks, as the manager would without a choice.
  const privateAttachments = privateChoice ?? !knownPublic

  const creating = useMutation({
    mutationFn: () =>
      api('POST /api/projects', {
        body: {
          repo: chosenRepo,
          key: key || keyFrom(chosenRepo),
          name: name || chosenRepo.split('/')[1],
          label,
          defaultRunnerId: chosenRunner === noRunner ? null : Number(chosenRunner),
          previews,
          privateAttachments,
          privateFiles,
        },
      }),
    onSuccess: async ({ project }) => {
      await queryClient.invalidateQueries({ queryKey: projectsQuery.queryKey })
      onCreated(project)
    },
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    creating.mutate()
  }

  if (repos.length === 0 && (github.isPending || github.isPlaceholderData)) return <Loading />

  if (repos.length === 0 && github.isError) return <Problem error={github.error} />

  if (installed.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        The GitHub App is not installed on any repository yet. Install it from the App&apos;s page on GitHub, then open
        this again.
      </p>
    )
  }

  if (repos.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Every repository the GitHub App is installed on is archived on GitHub. Unarchive one, or install the App on
        another, then open this again.
      </p>
    )
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field
        id="project-repo"
        label="Repository"
        hintId={chosenRepoProjects.length > 0 ? repoHintId : undefined}
        hint={
          <>
            <RepoProjectsHint id={repoHintId} projects={chosenRepoProjects} repo={chosenRepo} label={label} />
            {repos.length < installed.length && (
              <p className="text-muted-foreground text-xs">Repositories archived on GitHub aren&apos;t listed.</p>
            )}
          </>
        }
      >
        <SearchableDropdown
          groups={groups}
          value={chosenRepo}
          onValueChange={setRepo}
          searchLabel="Search repositories"
          emptyText="No repositories match."
        />
      </Field>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <Field
          id="project-key"
          label="Key"
          placeholder={keyFrom(chosenRepo) || 'WEB'}
          value={key}
          onChange={(e) => setKey(e.target.value.toUpperCase())}
          hint={<p className="text-muted-foreground text-xs">Items become KEY-1, KEY-2…</p>}
        />
        <Field id="project-label" label="Label" value={label} onChange={(e) => setLabel(e.target.value)} required />
      </div>
      <Field
        id="project-name"
        label="Name"
        placeholder={chosenRepo.split('/')[1]}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Field id="project-runner" label="Default Runner">
        <Dropdown
          options={[
            ...runners.map((runner) => ({ value: String(runner.id), label: runner.name })),
            { value: noRunner, label: 'None: pick one for each Run' },
          ]}
          value={chosenRunner}
          onValueChange={setRunnerId}
        />
      </Field>
      <Field
        id="project-previews"
        label="Previews"
        hintId={previewsHintId}
        hint={
          <PreviewsHint
            id={previewsHintId}
            previews={previews}
            privateAttachments={privateAttachments}
            knownPublic={knownPublic}
          />
        }
      >
        <Dropdown
          options={projectPreviews.map((value) => ({ value, label: projectPreviewsNames[value] }))}
          value={previews}
          onValueChange={(value) => setPreviews(value as ProjectPreviews)}
        />
      </Field>
      <CheckboxField
        id="project-private-attachments"
        label="Private attachments"
        checked={privateAttachments}
        onCheckedChange={setPrivateChoice}
        hint={
          <>
            <p>{privateAttachmentsHint}</p>
            {privateChoice === null && (
              <p>
                {knownPublic
                  ? `Off because ${chosenRepo} is public on GitHub.`
                  : `On because ${chosenRepo} isn't known to be public on GitHub.`}
              </p>
            )}
          </>
        }
      />
      <CheckboxField
        id="project-private-files"
        label="Private files"
        checked={privateFiles}
        onCheckedChange={setPrivateFiles}
        hint={<PrivateFilesHint />}
      />
      <Problem error={creating.error} />
      <Button type="submit" disabled={creating.isPending} className="self-end">
        Create project
      </Button>
    </form>
  )
}
