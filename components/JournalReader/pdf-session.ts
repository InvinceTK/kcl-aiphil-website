import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'

const SPREAD_CSS_WIDTH = 1100
const GUTTER_CSS = 8

export type SpreadAssets = {
  full: string
  left: string
  right: string
  cssWidth: number
  cssHeight: number
}

export type TurnTextures = {
  front: string
  back: string
  under: string
  destination: SpreadAssets
}

export type SpreadPreview = {
  full: string
  cssWidth: number
  cssHeight: number
}

export type PdfSession = {
  spreadCount: number
  /** Resolves once every spread in the issue is known. */
  planned: Promise<void>
  /** The resting spread image, before the transparent half-textures are encoded. */
  preview(index: number): Promise<SpreadPreview>
  ensure(index: number, priority?: RenderPriority): Promise<SpreadAssets>
  get(index: number): SpreadAssets | undefined
  texturesForTurn(from: number, to: number): Promise<TurnTextures>
}

type RenderPriority = 'high' | 'low'

const sessions = new Map<string, Promise<PdfSession>>()
const pdfBytes = new Map<string, Promise<Uint8Array>>()
let pdfjsModule: Promise<typeof import('pdfjs-dist')> | null = null

let activeRenders = 0
const highQueue: Array<() => void> = []
const lowQueue: Array<() => void> = []

function pumpRenders() {
  while (activeRenders < 2) {
    const next = highQueue.shift() ?? lowQueue.shift()
    if (!next) return
    activeRenders += 1
    next()
  }
}

function withRenderSlot<T>(priority: RenderPriority, work: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const start = () => {
      Promise.resolve()
        .then(work)
        .then(resolve, reject)
        .finally(() => {
          activeRenders -= 1
          pumpRenders()
        })
    }
    ;(priority === 'high' ? highQueue : lowQueue).push(start)
    pumpRenders()
  })
}

function loadPdfjs() {
  if (!pdfjsModule) {
    pdfjsModule = import('pdfjs-dist').then((pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        '../../node_modules/pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString()
      return pdfjs
    })
  }
  return pdfjsModule
}

function loadPdfBytes(url: string) {
  const existing = pdfBytes.get(url)
  if (existing) return existing
  const pending = fetch(url).then(async (response) => {
    if (!response.ok) throw new Error('Could not fetch the issue PDF')
    return new Uint8Array(await response.arrayBuffer())
  })
  pdfBytes.set(url, pending)
  pending.catch(() => {
    pdfBytes.delete(url)
  })
  return pending
}

type SpreadPlan =
  | { kind: 'pair'; left: number | null; right: number | null }
  | { kind: 'composed'; page: number }

function planSpreads(pages: Array<{ number: number; width: number; height: number }>): SpreadPlan[] {
  const portrait = pages.filter((page) => page.height >= page.width)
  const portraitWidth = Math.min(...(portrait.length ? portrait : pages).map((page) => page.width))
  const plans: SpreadPlan[] = []
  let pending: number | null = null

  for (const page of pages) {
    const composed = page.width > page.height && page.width > portraitWidth * 1.45
    if (composed) {
      if (pending != null) {
        plans.push({ kind: 'pair', left: null, right: pending })
        pending = null
      }
      plans.push({ kind: 'composed', page: page.number })
      continue
    }
    if (pending == null) {
      pending = page.number
      continue
    }
    plans.push({ kind: 'pair', left: pending, right: page.number })
    pending = null
  }

  if (pending != null) plans.push({ kind: 'pair', left: pending, right: null })
  return plans
}

function stablePlans(
  pages: Array<{ number: number; width: number; height: number }>,
  totalPages: number,
): SpreadPlan[] {
  const plans = planSpreads(pages)
  if (pages.length < totalPages) {
    const last = plans[plans.length - 1]
    if (last?.kind === 'pair' && (last.left == null || last.right == null)) plans.pop()
  }
  return plans
}

function targetPixelHeight(page: PDFPageProxy, dpr: number, fullSpread: boolean) {
  const base = page.getViewport({ scale: 1 })
  const cssWidth = fullSpread ? SPREAD_CSS_WIDTH : (SPREAD_CSS_WIDTH - GUTTER_CSS) / 2
  const cssHeight = cssWidth * (base.height / base.width)
  return Math.max(1, Math.round(cssHeight * dpr))
}

function releaseCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 0
  canvas.height = 0
}

function blankCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, width)
  canvas.height = Math.max(1, height)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not draw the page')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  return canvas
}

function canvasToUrl(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<string> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(URL.createObjectURL(blob))
        return
      }
      if (type !== 'image/png') {
        canvasToUrl(canvas, 'image/png').then(resolve, reject)
        return
      }
      reject(new Error('Could not encode a page texture'))
    }, type, quality)
  })
}

async function renderPage(page: PDFPageProxy, pixelHeight: number, priority: RenderPriority) {
  const base = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale: pixelHeight / base.height })
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.ceil(viewport.width))
  canvas.height = Math.max(1, Math.ceil(viewport.height))

  try {
    await withRenderSlot(priority, async () => {
      const task = page.render({
        canvas,
        viewport,
        background: '#ffffff',
        annotationMode: 0,
      })
      await task.promise
    })
  } finally {
    page.cleanup()
  }

  return canvas
}

export function openSession(url: string): Promise<PdfSession> {
  const existing = sessions.get(url)
  if (existing) return existing
  const created = createSession(url).catch((error) => {
    sessions.delete(url)
    throw error
  })
  sessions.set(url, created)
  return created
}

async function createSession(url: string): Promise<PdfSession> {
  const pdfjs = await loadPdfjs()
  const bytes = await loadPdfBytes(url)
  const doc = await pdfjs.getDocument({
    data: bytes.slice(),
    disableWorkerRendering: true,
  }).promise
  return buildSession(doc)
}

async function buildSession(doc: PDFDocumentProxy): Promise<PdfSession> {
  if (doc.numPages < 1) throw new Error('This issue has no pages')
  const measured: Array<{ number: number; width: number; height: number }> = []
  const plans: SpreadPlan[] = []

  async function measureNext() {
    const number = measured.length + 1
    const page = await doc.getPage(number)
    const viewport = page.getViewport({ scale: 1 })
    measured.push({ number, width: viewport.width, height: viewport.height })
    const stable = stablePlans(measured, doc.numPages)
    if (stable.length >= plans.length) plans.splice(0, plans.length, ...stable)
  }

  while (plans.length < 2 && measured.length < doc.numPages) {
    await measureNext()
  }
  if (plans.length < 1) throw new Error('This issue has no pages')

  let finishPlanning: () => void = () => {}
  const planned = new Promise<void>((resolve) => {
    finishPlanning = resolve
  })
  void (async () => {
    try {
      while (measured.length < doc.numPages) await measureNext()
      plans.splice(0, plans.length, ...planSpreads(measured))
    } catch (error) {
      console.error(error)
    } finally {
      finishPlanning()
    }
  })()

  const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
  const jobs = new Map<number, Promise<SpreadAssets>>()
  const previews = new Map<number, Promise<SpreadPreview>>()
  const ready = new Map<number, SpreadAssets>()

  async function encodeSpread(
    full: HTMLCanvasElement,
    leftTex: HTMLCanvasElement,
    rightTex: HTMLCanvasElement,
    rendered: HTMLCanvasElement[],
    onPreview: (view: SpreadPreview) => void,
  ): Promise<SpreadAssets> {
    const cssWidth = full.width / dpr
    const cssHeight = full.height / dpr
    const urls: string[] = []
    let shown = false
    try {
      const fullUrl = await canvasToUrl(full, 'image/jpeg', 0.86)
      urls.push(fullUrl)
      onPreview({ full: fullUrl, cssWidth, cssHeight })
      shown = true
      const [leftUrl, rightUrl] = await Promise.all([
        canvasToUrl(leftTex, 'image/webp'),
        canvasToUrl(rightTex, 'image/webp'),
      ])
      urls.push(leftUrl, rightUrl)
      return { full: fullUrl, left: leftUrl, right: rightUrl, cssWidth, cssHeight }
    } catch (error) {
      if (!shown) {
        for (const url of urls) URL.revokeObjectURL(url)
      }
      throw error
    } finally {
      releaseCanvas(full)
      releaseCanvas(leftTex)
      releaseCanvas(rightTex)
      for (const canvas of rendered) releaseCanvas(canvas)
    }
  }

  async function renderPair(
    leftNumber: number | null,
    rightNumber: number | null,
    priority: RenderPriority,
    onPreview: (view: SpreadPreview) => void,
  ) {
    const probeNumber = leftNumber ?? rightNumber
    if (!probeNumber) throw new Error('This issue has no pages')
    const probe = await doc.getPage(probeNumber)
    const pixelHeight = targetPixelHeight(probe, dpr, false)
    const leftPage = leftNumber ? (leftNumber === probeNumber ? probe : await doc.getPage(leftNumber)) : null
    const rightPage = rightNumber ? (rightNumber === probeNumber ? probe : await doc.getPage(rightNumber)) : null
    const [renderedLeft, renderedRight] = await Promise.all([
      leftPage ? renderPage(leftPage, pixelHeight, priority) : Promise.resolve(null),
      rightPage ? renderPage(rightPage, pixelHeight, priority) : Promise.resolve(null),
    ])

    const rendered: HTMLCanvasElement[] = []
    let leftSheet = renderedLeft
    let rightSheet = renderedRight
    if (leftSheet) rendered.push(leftSheet)
    if (rightSheet) rendered.push(rightSheet)
    if (!leftSheet && rightSheet) {
      leftSheet = blankCanvas(rightSheet.width, rightSheet.height)
      rendered.push(leftSheet)
    }
    if (!rightSheet && leftSheet) {
      rightSheet = blankCanvas(leftSheet.width, leftSheet.height)
      rendered.push(rightSheet)
    }
    if (!leftSheet || !rightSheet) throw new Error('Could not draw the page')

    const gutterPx = Math.max(1, Math.round(GUTTER_CSS * dpr))
    const height = Math.max(leftSheet.height, rightSheet.height)
    const half = Math.max(leftSheet.width, rightSheet.width)
    const width = half * 2 + gutterPx
    const leftX = half - leftSheet.width
    const rightX = half + gutterPx
    const full = document.createElement('canvas')
    const leftTex = document.createElement('canvas')
    const rightTex = document.createElement('canvas')
    for (const canvas of [full, leftTex, rightTex]) {
      canvas.width = width
      canvas.height = height
    }
    const fullCtx = full.getContext('2d')
    const leftCtx = leftTex.getContext('2d')
    const rightCtx = rightTex.getContext('2d')
    if (!fullCtx || !leftCtx || !rightCtx) throw new Error('Could not draw the page')

    leftCtx.clearRect(0, 0, width, height)
    rightCtx.clearRect(0, 0, width, height)
    fullCtx.drawImage(leftSheet, leftX, 0, leftSheet.width, height)
    fullCtx.drawImage(rightSheet, rightX, 0, rightSheet.width, height)
    fullCtx.fillStyle = '#141210'
    fullCtx.fillRect(half, 0, gutterPx, height)
    leftCtx.drawImage(leftSheet, leftX, 0, leftSheet.width, height)
    rightCtx.drawImage(rightSheet, rightX, 0, rightSheet.width, height)
    return encodeSpread(full, leftTex, rightTex, rendered, onPreview)
  }

  async function renderComposed(
    pageNumber: number,
    priority: RenderPriority,
    onPreview: (view: SpreadPreview) => void,
  ) {
    const page = await doc.getPage(pageNumber)
    const sheet = await renderPage(page, targetPixelHeight(page, dpr, true), priority)
    const { width, height } = sheet
    const full = document.createElement('canvas')
    const leftTex = document.createElement('canvas')
    const rightTex = document.createElement('canvas')
    for (const canvas of [full, leftTex, rightTex]) {
      canvas.width = width
      canvas.height = height
    }
    const fullCtx = full.getContext('2d')
    const leftCtx = leftTex.getContext('2d')
    const rightCtx = rightTex.getContext('2d')
    if (!fullCtx || !leftCtx || !rightCtx) throw new Error('Could not draw the page')
    fullCtx.drawImage(sheet, 0, 0)
    leftCtx.drawImage(sheet, 0, 0)
    rightCtx.drawImage(sheet, 0, 0)
    const mid = Math.round(width / 2)
    leftCtx.clearRect(mid, 0, width - mid, height)
    rightCtx.clearRect(0, 0, mid, height)
    return encodeSpread(full, leftTex, rightTex, [sheet], onPreview)
  }

  async function renderSpread(
    index: number,
    priority: RenderPriority,
    onPreview: (view: SpreadPreview) => void,
  ): Promise<SpreadAssets> {
    const plan = plans[index]
    if (!plan) throw new Error('That spread is outside the issue')
    if (plan.kind === 'composed') return renderComposed(plan.page, priority, onPreview)
    return renderPair(plan.left, plan.right, priority, onPreview)
  }

  function ensure(index: number, priority: RenderPriority = 'high') {
    if (index < 0 || index >= plans.length) {
      return Promise.reject(new Error('That spread is outside the issue'))
    }
    const existing = jobs.get(index)
    if (existing) return existing

    let resolvePreview: (view: SpreadPreview) => void = () => {}
    let rejectPreview: (error: unknown) => void = () => {}
    const previewPromise = new Promise<SpreadPreview>((resolve, reject) => {
      resolvePreview = resolve
      rejectPreview = reject
    })
    previews.set(index, previewPromise)

    const job = renderSpread(index, priority, resolvePreview).then(
      (assets) => {
        ready.set(index, assets)
        return assets
      },
      (error: unknown) => {
        jobs.delete(index)
        previews.delete(index)
        rejectPreview(error)
        throw error
      },
    )
    jobs.set(index, job)
    return job
  }

  function preview(index: number) {
    const existing = previews.get(index)
    if (existing) return existing
    const job = ensure(index, 'high')
    void job.catch(() => {})
    const created = previews.get(index)
    if (!created) return Promise.reject(new Error('That spread is outside the issue'))
    return created
  }

  return {
    get spreadCount() {
      return plans.length
    },
    planned,
    preview,
    ensure,
    get(index) {
      return ready.get(index)
    },
    async texturesForTurn(from, to) {
      const [current, destination] = await Promise.all([
        ensure(from, 'high'),
        ensure(to, 'high'),
      ])
      const forward = to > from
      return {
        front: forward ? current.right : current.left,
        back: forward ? destination.left : destination.right,
        under: forward ? destination.right : destination.left,
        destination,
      }
    },
  }
}
