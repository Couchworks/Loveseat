import { z } from 'zod'

export const projectSchema = z.object({
  id: z.number().int(),
  key: z.string(),
  name: z.string(),
  repo: z.string(),
  label: z.string(),
  installationId: z.number().int(),
  defaultRunnerId: z.number().int().nullable(),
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
  label: z.string().trim().min(1).max(50).default('sofa'),
  defaultRunnerId: z.number().int().nullable(),
})
export type CreateProjectRequest = z.input<typeof createProjectRequestSchema>

// The key and repo stay: Work Item keys and their branches are made from them.
export const updateProjectRequestSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  label: z.string().trim().min(1).max(50).optional(),
  defaultRunnerId: z.number().int().nullable().optional(),
})
export type UpdateProjectRequest = z.infer<typeof updateProjectRequestSchema>

export const projectResponseSchema = z.object({ project: projectSchema })
export type ProjectResponse = z.infer<typeof projectResponseSchema>

export const projectsResponseSchema = z.object({ projects: z.array(projectSchema) })
export type ProjectsResponse = z.infer<typeof projectsResponseSchema>

export const installationSchema = z.object({
  id: z.number().int(),
  account: z.string(),
  repos: z.array(z.string()),
})
export type Installation = z.infer<typeof installationSchema>

export const githubResponseSchema = z.object({
  configured: z.boolean(),
  installations: z.array(installationSchema),
})
export type GitHubResponse = z.infer<typeof githubResponseSchema>
