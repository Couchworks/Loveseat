import { z } from 'zod'
import { personaSchema } from './flow/personas/persona.ts'
import { phaseKeys } from './flow/types.ts'

/**
 * How Showcase sees the change running: `build` builds the site and uploads it as a Preview, unless the Project's CI
 * deployed the head commit; `ci` waits for the Project's CI only; `captures` runs the command the repository
 * declares in `.loveseat/captures.json`, which makes screenshots and videos instead of a Preview; `none` skips
 * Showcase.
 */
export const projectPreviews = ['build', 'ci', 'captures', 'none'] as const
export const projectPreviewsSchema = z.enum(projectPreviews)
export type ProjectPreviews = z.infer<typeof projectPreviewsSchema>

/** Phases a Project may pin to a Runner other than its default; Validate has no Runs. */
export const runnerPhaseKeySchema = z.enum(phaseKeys).exclude(['validate'])
export const phaseRunnersSchema = z.partialRecord(runnerPhaseKeySchema, z.number().int())
export type PhaseRunners = z.infer<typeof phaseRunnersSchema>

/** What the exact-copy check compares branches with: the volume's files as last listed. */
export const filesListSchema = z.object({ count: z.number().int(), totalBytes: z.number().int(), listedAt: z.string() })

/** A Project's private files volume; non-null while Loveseat remembers one, whether the setting is on or off. */
export const projectFilesSchema = z.object({
  volume: z.string(),
  addCommand: z.string(),
  replaceCommand: z.string(),
  list: filesListSchema.nullable(),
  listing: z.boolean(),
  listProblem: z.string().nullable(),
})
export type ProjectFiles = z.infer<typeof projectFilesSchema>

export const projectSchema = z.object({
  id: z.number().int(),
  key: z.string(),
  name: z.string(),
  repo: z.string(),
  label: z.string(),
  installationId: z.number().int(),
  defaultRunnerId: z.number().int().nullable(),
  phaseRunners: phaseRunnersSchema,
  previews: projectPreviewsSchema,
  /** Whether the files its Runs upload open only for signed-in Users, under a key the Worker never serves openly. */
  privateAttachments: z.boolean(),
  privateFiles: z.boolean(),
  files: projectFilesSchema.nullable(),
  createdAt: z.string(),
})
export type Project = z.infer<typeof projectSchema>

export const createProjectRequestSchema = z.object({
  key: z
    .string()
    .trim()
    .regex(/^[A-Z][A-Z0-9]{1,9}$/, 'Use 2 to 10 capital letters or digits, starting with a letter'),
  name: z.string().trim().min(1).max(80),
  repo: z
    .string()
    .trim()
    .regex(/^[\w.-]+\/[\w.-]+$/, 'Use owner/name'),
  label: z.string().trim().min(1).max(50).default('loveseat'),
  defaultRunnerId: z.number().int().nullable().default(null),
  phaseRunners: phaseRunnersSchema.default({}),
  previews: projectPreviewsSchema.default('build'),
  // No default: left out, the manager picks it from the repo's visibility.
  privateAttachments: z.boolean().optional(),
  privateFiles: z.boolean().default(false),
})
export type CreateProjectRequest = z.input<typeof createProjectRequestSchema>

// The key and repo stay: Work Item keys and their branches are made from them.
export const updateProjectRequestSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  label: z.string().trim().min(1).max(50).optional(),
  defaultRunnerId: z.number().int().nullable().optional(),
  phaseRunners: phaseRunnersSchema.optional(),
  previews: projectPreviewsSchema.optional(),
  privateAttachments: z.boolean().optional(),
  privateFiles: z.boolean().optional(),
})
export type UpdateProjectRequest = z.infer<typeof updateProjectRequestSchema>

/** Deleting a Project that has a private files volume deletes the volume too, so it must be confirmed. */
export type DeleteProjectQuery = { deleteFiles?: '1' }

export const projectResponseSchema = z.object({ project: projectSchema })
export type ProjectResponse = z.infer<typeof projectResponseSchema>

export const invalidPersonaFileSchema = z.object({ file: z.string(), problem: z.string() })
export type InvalidPersonaFile = z.infer<typeof invalidPersonaFileSchema>

export const personasResponseSchema = z.object({
  personas: z.array(personaSchema.extend({ builtIn: z.boolean() })),
  /** The repository's Persona files that were left out, and why. */
  invalid: z.array(invalidPersonaFileSchema),
  /** False when GitHub couldn't be read, so only the Built-in Personas are listed. */
  repositoryRead: z.boolean(),
})
export type PersonasResponse = z.infer<typeof personasResponseSchema>

export const projectsResponseSchema = z.object({ projects: z.array(projectSchema) })
export type ProjectsResponse = z.infer<typeof projectsResponseSchema>

export const installationSchema = z.object({
  id: z.number().int(),
  account: z.string(),
  repos: z.array(z.string()),
  /** The repos GitHub reports as archived: read-only, so no Project can be made on them. */
  archived: z.array(z.string()),
  /** The repos GitHub reports as public; any other, or one not yet listed, counts as private. */
  public: z.array(z.string()),
})
export type Installation = z.infer<typeof installationSchema>

const includesRepo = (repos: string[], repo: string) => repos.some((each) => each.toLowerCase() === repo.toLowerCase())

export const isArchived = (installation: Installation, repo: string) => includesRepo(installation.archived, repo)

export const isKnownPublic = (installation: Installation, repo: string) => includesRepo(installation.public, repo)

export const openRepos = (installation: Installation) =>
  installation.repos.filter((repo) => !isArchived(installation, repo))

export const githubResponseSchema = z.object({
  configured: z.boolean(),
  installations: z.array(installationSchema),
})
export type GitHubResponse = z.infer<typeof githubResponseSchema>
