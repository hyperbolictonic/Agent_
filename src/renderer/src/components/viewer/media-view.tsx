import { MusicIcon } from 'lucide-react'
import type { ReactNode } from 'react'

/** A video from a workspace URL, with the same overlay seam as images.
 * @primitive Native video player for workspace files.
 */
export function VideoView({
  src,
  name,
  overlay
}: {
  src: string
  name: string
  overlay?: ReactNode
}): React.JSX.Element {
  return (
    <div className="relative flex h-full min-h-0 items-center justify-center bg-black/40 p-4">
      <video src={src} controls aria-label={name} className="max-h-full max-w-full" />
      {overlay}
    </div>
  )
}

/** An audio file: a quiet card with the native transport.
 * @primitive Native audio player for workspace files.
 */
export function AudioView({ src, name }: { src: string; name: string }): React.JSX.Element {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
      <MusicIcon className="size-6 text-muted-foreground" />
      <p className="max-w-full truncate text-xs text-muted-foreground" title={name}>
        {name}
      </p>
      <audio src={src} controls aria-label={name} className="w-full max-w-md" />
    </div>
  )
}
