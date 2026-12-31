export type ByteRange = { offset: number; length: number }

/**
 * The one byte range a `Range` header asks of a file of `size` bytes: null to send the whole file, for no header,
 * a malformed or multi-range one, or another unit; 'unsatisfiable' when the range lies outside the file.
 */
export function parseRange(header: string | null, size: number): ByteRange | 'unsatisfiable' | null {
  const match = header?.trim().match(/^bytes=(\d*)-(\d*)$/i)
  if (!match) return null
  const [, first, last] = match
  if (first === '' && last === '') return null
  if (first === '') {
    const suffix = Number(last)
    if (suffix === 0 || size === 0) return 'unsatisfiable'
    const length = Math.min(suffix, size)
    return { offset: size - length, length }
  }
  const offset = Number(first)
  // RFC 9110 calls `bytes=5-2` invalid rather than unsatisfiable, so the header is ignored.
  if (last !== '' && Number(last) < offset) return null
  if (offset >= size) return 'unsatisfiable'
  const end = last === '' ? size - 1 : Math.min(Number(last), size - 1)
  return { offset, length: end - offset + 1 }
}
