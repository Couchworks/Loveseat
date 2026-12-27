import { useQuery } from '@tanstack/react-query'
import { Loading } from '@/components/Loading'
import { Problem } from '@/components/Problem'
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { projectPersonasQuery } from '@/lib/projectQueries'
import { InvalidPersonaFiles } from './InvalidPersonaFiles'
import { PersonaRow } from './PersonaRow'

export function PersonasView({ projectKey, repo }: { projectKey: string; repo: string }) {
  const { data, isPending, error } = useQuery(projectPersonasQuery(projectKey))
  return (
    <section aria-labelledby="personas" className="flex flex-col gap-3">
      <div>
        <h2 id="personas" className="font-medium">
          Personas
        </h2>
        <p className="text-muted-foreground text-sm">
          The expertise an issue’s label brings into its Work Item: it shapes the Agent of a Phase, or joins the
          Planners or Reviewers. The repository adds its own in <code className="text-xs">.loveseat/personas</code> on
          its main branch.
        </p>
      </div>
      {isPending && <Loading />}
      <Problem error={error} />
      {data && !data.repositoryRead && (
        <p role="alert" className="text-destructive text-sm">
          GitHub couldn’t be read, so only the Built-in Personas show.
        </p>
      )}
      {data && <InvalidPersonaFiles files={data.invalid} repo={repo} />}
      {data && (
        <div className="overflow-hidden rounded-lg border">
          <Table aria-label="Personas">
            <TableHeader>
              <TableRow>
                <TableHead>Persona</TableHead>
                <TableHead>Label</TableHead>
                <TableHead className="hidden sm:table-cell">Phases</TableHead>
                <TableHead className="hidden md:table-cell">From</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.personas.map((persona) => (
                <PersonaRow key={persona.slug} persona={persona} repo={repo} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  )
}
