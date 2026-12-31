type PartialContent = { status: number; contentLength: number }

/** An R2 object as a response; HEAD answers with the headers and no body. */
export function objectResponse(
  object: R2Object | R2ObjectBody,
  method: string,
  headers: Record<string, string>,
  partial?: PartialContent,
) {
  const all = new Headers(headers)
  object.writeHttpMetadata(all)
  all.set('etag', object.httpEtag)
  all.set('content-length', String(partial?.contentLength ?? object.size))
  all.set('x-content-type-options', 'nosniff')
  const body = method === 'HEAD' || !('body' in object) ? null : object.body
  return new Response(body, { status: partial?.status ?? 200, headers: all })
}
