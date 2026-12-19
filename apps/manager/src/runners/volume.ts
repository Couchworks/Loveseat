export const claudeConfigDir = '/claude'

export const volumeOf = (runnerId: number) => `sofa-lite-claude-${runnerId}`

export const signInCommandOf = (runnerId: number, image: string) =>
  `docker run -it --rm -v ${volumeOf(runnerId)}:${claudeConfigDir} ${image} claude auth login`
