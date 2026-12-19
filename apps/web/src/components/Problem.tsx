export function Problem({ error }: { error: unknown }) {
  if (!error) return null
  return (
    <p role="alert" className="text-destructive text-sm">
      {error instanceof Error ? error.message : 'Something went wrong.'}
    </p>
  )
}
