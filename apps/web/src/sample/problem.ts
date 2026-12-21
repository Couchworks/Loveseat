/** An error answer, with the status and wording the manager uses. */
export class SampleProblem extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const notFound = () => new SampleProblem(404, 'not found')

export const refused = (message: string) => new SampleProblem(409, message)

export function found<T>(value: T | undefined): T {
  if (value === undefined) throw notFound()
  return value
}
