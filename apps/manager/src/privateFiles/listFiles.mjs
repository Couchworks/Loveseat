// Prints a JSON line `{ path, size, sha }` for each non-empty file below the folder, with `sha` its Git blob hash as
// `git hash-object --no-filters` gives it, then `{ done: true, unreadable }`. Runs in a Run's image, so plain Node.
// A listing without the last line was cut short. Symlinks aren't followed: Git would store the link, not the file.
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { lstat, readdir } from 'node:fs/promises'
import { join } from 'node:path'

const root = process.argv.at(-1)
const unreadable = []

async function blobSha(file, size) {
  const hash = createHash('sha1').update(`blob ${size}\0`)
  let read = 0
  for await (const chunk of createReadStream(file)) {
    hash.update(chunk)
    read += chunk.length
  }
  // A file that changed while it was read has no single hash to compare.
  if (read !== size) throw new Error('changed while listed')
  return hash.digest('hex')
}

async function list(folder, prefix) {
  let names
  try {
    names = (await readdir(folder)).sort()
  } catch {
    unreadable.push(prefix || '.')
    return
  }
  for (const name of names) {
    const path = prefix + name
    const file = join(folder, name)
    const facts = await lstat(file)
    if (facts.isDirectory()) await list(file, `${path}/`)
    else if (facts.isFile() && facts.size > 0) {
      try {
        process.stdout.write(`${JSON.stringify({ path, size: facts.size, sha: await blobSha(file, facts.size) })}\n`)
      } catch {
        unreadable.push(path)
      }
    }
  }
}

await list(root, '')
process.stdout.write(`${JSON.stringify({ done: true, unreadable })}\n`)
