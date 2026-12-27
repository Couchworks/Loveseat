import type { InvalidPersonaFile } from '@loveseat/shared'
import { PersonaFileLink } from './PersonaFileLink'

export function InvalidPersonaFiles({ files, repo }: { files: InvalidPersonaFile[]; repo: string }) {
  if (files.length === 0) return null
  return (
    <div className="border-destructive/40 flex flex-col gap-1 rounded-lg border px-3 py-2 text-sm">
      <p className="font-medium">Left out, because the file is invalid</p>
      <ul aria-label="Invalid Persona files" className="flex flex-col gap-1">
        {files.map(({ file, problem }) => (
          <li key={file}>
            <PersonaFileLink repo={repo} file={file} />
            <span className="text-destructive">: {problem}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
