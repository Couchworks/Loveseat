/** An R2 object as a response; HEAD answers with the headers and no body. */
export function objectResponse(object: R2Object | R2ObjectBody, method: string, headers: Record<string, string>) {
  const all = new Headers(headers)
  object.writeHttpMetadata(all)
  all.set('etag', object.httpEtag)
  all.set('content-length', String(object.size))
  all.set('x-content-type-options', 'nosniff')
  const body = method === 'HEAD' || !('body' in object) ? null : object.body
  return new Response(body, { headers: all })
}
