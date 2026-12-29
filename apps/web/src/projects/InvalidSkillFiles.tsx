import type { InvalidSkillFile } from '@loveseat/shared'
import { SkillFileLink } from './SkillFileLink'

export function InvalidSkillFiles({ files, repo }: { files: InvalidSkillFile[]; repo: string }) {
  if (files.length === 0) return null
  return (
    <div className="border-destructive/40 flex flex-col gap-1 rounded-lg border px-3 py-2 text-sm">
      <p className="font-medium">Left out, because the file is invalid</p>
      <ul aria-label="Invalid skill files" className="flex flex-col gap-1">
        {files.map(({ path, problem }) => (
          <li key={path}>
            <SkillFileLink repo={repo} path={path} />
            <span className="text-destructive">: {problem}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
