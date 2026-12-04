import { createReadStream } from 'node:fs'
import { realpath, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { Readable } from 'node:stream'
import { protocol } from 'electron'
import type { Services } from './composition'
import { insideRoot } from './computer/contained'

/** Enough types for the media and table wrappers; anything else is octets. */
const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/mp4',
  '.ogv': 'video/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.flac': 'audio/flac',
  '.aac': 'audio/aac',
  '.opus': 'audio/ogg',
  '.csv': 'text/csv',
  '.tsv': 'text/tab-separated-values',
  '.pdf': 'application/pdf'
}

/** Register the scheme before the app is ready so streams and fetch work. */
export function registerWorkspaceScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'agent-file',
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
        stream: true
      }
    }
  ])
}

/** The workspace a `bot` or `chat` URL names, if it still exists. */
async function rootFor(services: Services, scope: string, id: string): Promise<string | null> {
  if (scope === 'bot') {
    const bot = (await services.registry.list()).find((entry) => entry.id === id)
    return bot?.workspace ?? null
  }
  if (scope === 'chat') {
    const chat = (await services.chats.list()).find((entry) => entry.id === id)
    return chat?.workspace ?? null
  }
  return null
}

/** Parse `bytes=start-end`; undefined when the header is absent or unusable. */
function parseRange(header: string | null, size: number): { start: number; end: number } | null {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/)
  if (!match) return null
  const start = match[1] ? Number(match[1]) : 0
  const end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return null
  return { start, end }
}

/** CORS headers so fetch-based viewers (PDF.js) can read workspace files. */
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-expose-headers': 'content-length, content-range, accept-ranges',
  'access-control-allow-headers': 'range'
}

/** Serve one workspace file as a stream, with range support for media seeking. */
async function serve(services: Services, request: Request): Promise<Response> {
  const url = new URL(request.url)
  const segments = url.pathname.split('/').filter(Boolean).map(decodeURIComponent)
  const id = segments.shift()
  const relative = segments.join('/')
  if (!id || !relative) return new Response('Not found', { status: 404 })

  const root = await rootFor(services, url.hostname, id)
  if (!root) return new Response('Not found', { status: 404 })

  // Same boundary as the file APIs, through symlinks: resolve both the root
  // and the target to their real paths before serving a byte.
  const file = resolve(root, relative)
  if (file !== root && !file.startsWith(`${root}${sep}`)) {
    return new Response('Forbidden', { status: 403 })
  }
  const real = await Promise.all([realpath(root), realpath(file)]).catch(() => null)
  if (!real) return new Response('Not found', { status: 404 })
  const [realRoot, realTarget] = real
  if (!insideRoot(realRoot, realTarget)) return new Response('Forbidden', { status: 403 })

  const info = await stat(realTarget).catch(() => null)
  if (!info?.isFile()) return new Response('Not found', { status: 404 })

  const type = MIME[extname(realTarget).toLowerCase()] ?? 'application/octet-stream'
  const range = parseRange(request.headers.get('range'), info.size)
  if (range) {
    const stream = createReadStream(realTarget, { start: range.start, end: range.end })
    return new Response(Readable.toWeb(stream) as unknown as ReadableStream, {
      status: 206,
      headers: {
        'content-type': type,
        'content-length': String(range.end - range.start + 1),
        'content-range': `bytes ${range.start}-${range.end}/${info.size}`,
        'accept-ranges': 'bytes',
        'cache-control': 'no-store',
        ...CORS
      }
    })
  }

  return new Response(Readable.toWeb(createReadStream(realTarget)) as unknown as ReadableStream, {
    headers: {
      'content-type': type,
      'content-length': String(info.size),
      'accept-ranges': 'bytes',
      'cache-control': 'no-store',
      ...CORS
    }
  })
}

/** Wire `agent-file://<bot|chat>/<id>/<path>` to the matching workspace. */
export function registerWorkspaceProtocol(services: Services): void {
  protocol.handle('agent-file', (request) => serve(services, request))
}
