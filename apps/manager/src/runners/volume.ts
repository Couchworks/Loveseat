import { randomUUID } from 'node:crypto'

export const claudeConfigDir = '/claude'

export const newVolumeName = () => `sofa-lite-claude-${randomUUID().slice(0, 8)}`

export const signInCommandOf = (volumeName: string, image: string) =>
  `docker run -it --rm -v ${volumeName}:${claudeConfigDir} ${image} claude auth login`
