const heights = { small: 'max-h-32', large: 'max-h-64' }

/** A muted recording with the browser's own controls; Safari plays it only when the server answers Range requests. */
export function Video({ url, name, size = 'large' }: { url: string; name: string; size?: keyof typeof heights }) {
  return (
    <video
      src={url}
      controls
      muted
      playsInline
      preload="metadata"
      aria-label={`${name}, video`}
      className={`${heights[size]} max-w-full self-start rounded-lg border bg-black`}
    >
      Your browser can't play this video.{' '}
      <a href={url} className="underline underline-offset-4">
        Open it
      </a>
      .
    </video>
  )
}
