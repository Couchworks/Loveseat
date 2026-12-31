/** Where a Work Item Run sees its Project's private files, read-only. */
export const filesTarget = '/files'

// COPYFILE_DISABLE stops macOS tar adding `._*` files and does nothing to GNU tar. Runs read as `worker`, not root,
// hence the chmod.
const fillCommand = (volume: string, unpack: string) =>
  `COPYFILE_DISABLE=1 tar -cf - . | ssh <host> 'docker run -i --rm -v ${volume}:${filesTarget} alpine sh -c "${unpack} && chmod -R a+rX ${filesTarget}"'`

export const filesCommandsOf = (volume: string) => ({
  addCommand: fillCommand(volume, `tar -xf - -C ${filesTarget}`),
  replaceCommand: fillCommand(volume, `find ${filesTarget} -mindepth 1 -delete && tar -xf - -C ${filesTarget}`),
})
