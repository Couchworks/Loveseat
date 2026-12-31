export function Problem({ error }: { error: unknown }) {
  if (!error) return null
  return (
    <p role="alert" className="text-destructive text-sm whitespace-pre-line">
      {error instanceof Error ? error.message : 'Something went wrong.'}
    </p>
  )
}
