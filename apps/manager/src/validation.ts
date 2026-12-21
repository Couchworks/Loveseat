import { validator } from 'hono/validator'
import { z } from 'zod'

export const jsonBody = <T>(schema: z.ZodType<T>) =>
  validator('json', (value, c) => {
    const parsed = schema.safeParse(value)
    if (!parsed.success) return c.json({ error: z.prettifyError(parsed.error) }, 400)
    return parsed.data
  })

export const queryParams = <T>(schema: z.ZodType<T, unknown>) =>
  validator('query', (value, c) => {
    const parsed = schema.safeParse(value)
    if (!parsed.success) return c.json({ error: z.prettifyError(parsed.error) }, 400)
    return parsed.data
  })

export const idParam = (raw: string) => {
  const id = Number(raw)
  return Number.isInteger(id) && id > 0 ? id : null
}
