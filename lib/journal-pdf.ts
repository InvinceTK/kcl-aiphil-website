/** Where the reader should load an issue PDF from. Local files stay on this origin. */
export function readerSrc(issue: { number: number; pdf: string }): string {
  if (issue.pdf.startsWith('/') && !issue.pdf.startsWith('//')) return issue.pdf
  return `/api/journal/pdf?issue=${issue.number}`
}

/** Pull a Drive file id out of a share or download URL. */
export function extractDriveFileId(url: string): string | null {
  try {
    const parsed = new URL(url)
    const host = parsed.hostname
    const isGoogle =
      host === 'drive.google.com' ||
      host === 'docs.google.com' ||
      host.endsWith('.googleusercontent.com')
    if (!isGoogle) return null
    const fromPath = parsed.pathname.match(/\/file\/d\/([^/]+)/)
    if (fromPath) return fromPath[1]
    return parsed.searchParams.get('id')
  } catch {
    return null
  }
}

export function driveDownloadUrl(fileId: string): string {
  return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`
}
