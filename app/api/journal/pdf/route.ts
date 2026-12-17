import { readFile } from 'fs/promises'
import path from 'path'
import { getIssues } from '@/lib/content'
import { driveDownloadUrl, extractDriveFileId } from '@/lib/journal-pdf'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const drivePdfs = new Map<string, Promise<Uint8Array>>()

function pdfResponse(bytes: Uint8Array, request: Request) {
  const total = bytes.byteLength
  const headers = new Headers({
    'Content-Type': 'application/pdf',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=3600',
  })
  const range = request.headers.get('range')
  if (!range) {
    headers.set('Content-Length', String(total))
    return new Response(bytes.slice(), { status: 200, headers })
  }

  const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim())
  if (!match) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${total}` },
    })
  }

  const start = match[1] === '' ? 0 : Number(match[1])
  const end = match[2] === '' ? total - 1 : Number(match[2])
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= total) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${total}` },
    })
  }

  const safeEnd = Math.min(end, total - 1)
  const slice = bytes.slice(start, safeEnd + 1)
  headers.set('Content-Length', String(slice.byteLength))
  headers.set('Content-Range', `bytes ${start}-${safeEnd}/${total}`)
  return new Response(slice, { status: 206, headers })
}

function loadDrivePdf(fileId: string): Promise<Uint8Array> {
  const existing = drivePdfs.get(fileId)
  if (existing) return existing

  const pending = (async () => {
    const upstream = await fetch(driveDownloadUrl(fileId), {
      headers: {
        'User-Agent': 'Mozilla/5.0',
        Accept: 'application/pdf,*/*',
      },
      cache: 'no-store',
      redirect: 'follow',
    })
    if (!upstream.ok || !upstream.body) throw new Error('Could not fetch the issue PDF')
    const type = upstream.headers.get('content-type') || ''
    if (type.includes('text/html')) throw new Error('Could not fetch the issue PDF')
    const bytes = new Uint8Array(await upstream.arrayBuffer())
    if (bytes.byteLength < 5 || new TextDecoder().decode(bytes.subarray(0, 5)) !== '%PDF-') {
      throw new Error('Could not fetch the issue PDF')
    }
    return bytes
  })()

  drivePdfs.set(fileId, pending)
  pending.catch(() => {
    drivePdfs.delete(fileId)
  })
  return pending
}

function localPdfPath(publicPath: string): string | null {
  if (!publicPath.startsWith('/') || publicPath.includes('\0')) return null
  const publicDir = path.resolve(process.cwd(), 'public')
  const resolved = path.resolve(publicDir, publicPath.slice(1))
  if (resolved !== publicDir && !resolved.startsWith(publicDir + path.sep)) return null
  return resolved
}

async function localPdfResponse(filePath: string, request: Request) {
  const data = await readFile(filePath)
  return pdfResponse(data, request)
}

export async function GET(request: Request) {
  const number = Number(new URL(request.url).searchParams.get('issue'))
  if (!Number.isInteger(number) || number < 1) {
    return new Response('Unknown issue', { status: 400 })
  }

  const issue = getIssues().find((item) => item.number === number)
  if (!issue?.pdf) {
    return new Response('No PDF for this issue', { status: 404 })
  }

  if (issue.pdf.startsWith('/') && !issue.pdf.startsWith('//')) {
    const filePath = localPdfPath(issue.pdf)
    if (!filePath) return new Response('Invalid PDF path', { status: 400 })
    try {
      return await localPdfResponse(filePath, request)
    } catch {
      return new Response('PDF file is missing', { status: 404 })
    }
  }

  const driveId = extractDriveFileId(issue.pdf)
  if (!driveId) {
    return new Response('Unsupported PDF source', { status: 400 })
  }

  try {
    const bytes = await loadDrivePdf(driveId)
    return pdfResponse(bytes, request)
  } catch {
    return new Response('Could not fetch the issue PDF', { status: 502 })
  }
}
