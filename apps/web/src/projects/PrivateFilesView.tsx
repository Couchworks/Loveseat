import type { Project, ProjectFiles } from '@loveseat/shared'
import { Command } from '@/components/Command'
import { FilesListView } from './FilesListView'

export function PrivateFilesView({ project }: { project: Project }) {
  const { files } = project
  if (!files) return null
  return (
    <section aria-labelledby="private-files" className="flex flex-col gap-3">
      <div>
        <h2 id="private-files" className="font-medium">
          Private files
        </h2>
        {project.privateFiles ? (
          <p className="text-muted-foreground text-sm">
            Work Item Runs read them at <code className="text-xs">/files</code>, read-only. They live in the Docker
            volume <code className="text-xs">{files.volume}</code> on the Loveseat host, not in the repository.
          </p>
        ) : (
          <p className="text-muted-foreground text-sm">
            Private files are off. The volume <code className="text-xs">{files.volume}</code> stays on the host; turn
            them on again in Edit to use it.
          </p>
        )}
      </div>
      {project.privateFiles && <FillCommands files={files} />}
      {project.privateFiles && <FilesListView projectKey={project.key} files={files} />}
    </section>
  )
}

function FillCommands({ files }: { files: ProjectFiles }) {
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="grid gap-1.5">
        <h3 className="font-medium">Add or replace files</h3>
        <p className="text-muted-foreground">Run it on another machine, in the folder that holds the files.</p>
        <Command command={files.addCommand} copyLabel="Copy the command that adds files" wrap />
      </div>
      <div className="grid gap-1.5">
        <h3 className="font-medium">Replace everything</h3>
        <p className="text-muted-foreground">Deletes what is in the volume first.</p>
        <Command command={files.replaceCommand} copyLabel="Copy the command that replaces every file" wrap />
      </div>
      <ul className="text-muted-foreground list-disc pl-5 text-xs">
        <li>
          <code>&lt;host&gt;</code> is the Loveseat host&apos;s SSH name, for a user who may run <code>docker</code>.
        </li>
        <li>
          <code>COPYFILE_DISABLE=1</code> stops macOS <code>tar</code> adding <code>._*</code> files, and does nothing
          elsewhere.
        </li>
        <li>
          The <code>chmod</code> is there because Runs read as the <code>worker</code> user, not root.
        </li>
      </ul>
    </div>
  )
}
