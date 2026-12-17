'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { animate, motion, useMotionValue, useTransform, type MotionValue } from 'framer-motion'
import { openSession, type PdfSession } from './pdf-session'
import styles from './MagazineViewer.module.css'

type ReadableIssue = {
  number: number
  title: string
  src: string
}

type Phase = 'caching' | 'warming' | 'flip' | 'turning'

type SpreadView = {
  full: string
  cssWidth: number
  cssHeight: number
}

type Leaf = {
  front: string
  back: string
  under: string
  direction: 'next' | 'prev'
  dest: number
}

const TURN_EASE = [0.24, 0.72, 0.2, 1] as const

const STATUS_WORD: Record<Phase, string> = {
  caching: 'Caching',
  warming: 'Warming',
  flip: 'Flip',
  turning: 'Flip',
}

function padSpread(value: number) {
  return String(value).padStart(2, '0')
}

function decodeImage(url: string) {
  const image = new Image()
  image.src = url
  return image.decode()
}

function shadowGradient(angle: number, heavy: boolean) {
  const start = heavy ? 'rgba(0,0,0,0.08)' : 'rgba(0,0,0,0.06)'
  const mid = heavy ? 'rgba(0,0,0,0.52)' : 'rgba(0,0,0,0.62)'
  return `linear-gradient(${angle}deg, ${start}, ${mid} 58%, transparent 90%)`
}

function highlightGradient(angle: number) {
  return `linear-gradient(${angle}deg, transparent 36%, rgba(255,255,255,0.16) 52%, transparent 66%)`
}

export default function MagazineViewer({
  issue,
  onClose,
}: {
  issue: ReadableIssue
  onClose: () => void
}) {
  const [phase, setPhase] = useState<Phase>('caching')
  const [spreadCount, setSpreadCount] = useState(0)
  const [index, setIndex] = useState(0)
  const [view, setView] = useState<SpreadView | null>(null)
  const [leaf, setLeaf] = useState<Leaf | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  const frameRef = useRef<HTMLDivElement>(null)
  const sessionRef = useRef<PdfSession | null>(null)
  const busy = useRef(false)
  const turnToken = useRef(0)
  const reduceMotion = useRef(false)
  const rotate = useMotionValue(0)
  const absRotate = useTransform(rotate, (value) => Math.abs(value))
  const revealOpacity = useTransform(absRotate, [0, 30, 78, 180], [0, 0, 1, 1])
  const gutterOpacity = useTransform(absRotate, [0, 58, 92, 126, 180], [0, 0.08, 0.22, 0.08, 0])

  useEffect(() => {
    reduceMotion.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }, [])

  useEffect(() => {
    frameRef.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    let cancelled = false

    async function load() {
      setPhase('caching')
      setError(null)
      try {
        const session = await openSession(issue.src)
        if (cancelled) return
        sessionRef.current = session
        setSpreadCount(session.spreadCount)

        const neighbors = [0, 1].filter((spread) => spread < session.spreadCount)
        const first = await session.preview(0)
        if (cancelled) return
        setIndex(0)
        setView({
          full: first.full,
          cssWidth: first.cssWidth,
          cssHeight: first.cssHeight,
        })

        await Promise.all([
          ...neighbors.map((spread) => session.ensure(spread, 'high')),
          session.planned,
        ])
        if (cancelled) return
        setSpreadCount(session.spreadCount)
        setPhase('flip')
        busy.current = false

        const rest: number[] = []
        for (let spread = 0; spread < session.spreadCount; spread += 1) {
          if (!neighbors.includes(spread)) rest.push(spread)
        }
        for (let cursor = 0; cursor < rest.length; cursor += 1) {
          if (cancelled) return
          await new Promise((resolve) => {
            window.setTimeout(resolve, 40)
          })
          if (cancelled) return
          try {
            await session.ensure(rest[cursor], 'low')
          } catch (backgroundError) {
            console.error(backgroundError)
          }
        }
      } catch (loadError) {
        if (cancelled) return
        console.error(loadError)
        setError('This issue could not be opened.')
      }
    }

    void load()
    return () => {
      cancelled = true
      turnToken.current += 1
      busy.current = false
    }
  }, [issue.src, attempt])

  useLayoutEffect(() => {
    if (!leaf) {
      rotate.set(0)
      return
    }

    const token = turnToken.current
    let stopped = false
    let controls: { stop: () => void; finished: Promise<unknown> } | null = null

    const frame = requestAnimationFrame(() => {
      if (stopped || token !== turnToken.current) return
      controls = animate(rotate, leaf.direction === 'next' ? -180 : 180, {
        duration: 2.25,
        ease: TURN_EASE,
      })
      void controls.finished
        .then(() => {
          if (stopped || token !== turnToken.current) return
          if (Math.abs(rotate.get()) < 170) return
          const destination = sessionRef.current?.get(leaf.dest)
          if (!destination) return
          setIndex(leaf.dest)
          setView({
            full: destination.full,
            cssWidth: destination.cssWidth,
            cssHeight: destination.cssHeight,
          })
          setLeaf(null)
          setPhase('flip')
          busy.current = false
        })
        .catch(() => {
          // Stopping the animation rejects in some versions of Framer Motion.
        })
    })

    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      controls?.stop()
    }
  }, [leaf, rotate])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function go(direction: 'next' | 'prev') {
    const session = sessionRef.current
    if (!session || busy.current || phase !== 'flip' || !view) return
    const dest = direction === 'next' ? index + 1 : index - 1
    if (dest < 0 || dest >= spreadCount) return

    const token = ++turnToken.current
    busy.current = true
    setPhase('warming')
    setError(null)

    try {
      const textures = await session.texturesForTurn(index, dest)
      if (token !== turnToken.current) return
      await Promise.all([
        decodeImage(textures.front),
        decodeImage(textures.back),
        decodeImage(textures.under),
      ])
      if (token !== turnToken.current) return

      if (reduceMotion.current) {
        setIndex(dest)
        setView({
          full: textures.destination.full,
          cssWidth: textures.destination.cssWidth,
          cssHeight: textures.destination.cssHeight,
        })
        setPhase('flip')
        busy.current = false
        return
      }

      setLeaf({
        front: textures.front,
        back: textures.back,
        under: textures.under,
        direction,
        dest,
      })
      setPhase('turning')
    } catch (turnError) {
      if (token !== turnToken.current) return
      console.error(turnError)
      setError('That page could not be turned.')
      setPhase('flip')
      busy.current = false
    }
  }

  function onFrameKey(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    void go(event.key === 'ArrowRight' ? 'next' : 'prev')
  }

  const canTurn = phase === 'flip' && view !== null
  const canPrev = canTurn && index > 0
  const canNext = canTurn && index < spreadCount - 1
  const ratio = view ? view.cssWidth / view.cssHeight : Math.SQRT2
  const counter = phase !== 'caching' && spreadCount > 0
    ? `${padSpread(index + 1)} / ${padSpread(spreadCount)}`
    : view
      ? `${padSpread(index + 1)} / \u2013\u2013`
      : '00 / 00'

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="journal-reader-title"
      aria-busy={phase === 'caching' || phase === 'warming'}
    >
      <div className={styles.heading}>
        <p id="journal-reader-title" className={styles.issueName}>
          Issue {issue.number}: {issue.title}
        </p>
        <button type="button" className={styles.control} onClick={onClose}>
          Close
        </button>
      </div>

      <div className={styles.toolbar}>
        <button
          type="button"
          className={styles.control}
          onClick={() => void go('prev')}
          disabled={!canPrev}
        >
          Previous
        </button>
        <div className={styles.readout}>
          <span className={styles.counter} aria-label={spreadCount > 0 ? `Spread ${index + 1} of ${spreadCount}` : 'Loading spreads'}>
            {counter}
          </span>
          <span className={styles.divider} aria-hidden="true" />
          <span className={styles.status} aria-live="polite">
            {STATUS_WORD[phase]}
          </span>
        </div>
        <button
          type="button"
          className={styles.control}
          onClick={() => void go('next')}
          disabled={!canNext}
        >
          Next
        </button>
      </div>

      <div
        ref={frameRef}
        className={styles.frame}
        tabIndex={0}
        role="group"
        aria-label="Issue pages. Arrow keys or either half of the spread turn the page."
        style={{ '--spread': ratio } as React.CSSProperties}
        onKeyDown={onFrameKey}
      >
        <div className={styles.vignette} aria-hidden="true" />
        {view && (
          // Blob URLs from canvas.toBlob cannot go through next/image.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={view.full}
            alt={`Issue ${issue.number}, spread ${index + 1}`}
            className={`${styles.sheet} ${styles.base}`}
            draggable={false}
          />
        )}
        {leaf && (
          <motion.img
            src={leaf.under}
            alt=""
            className={`${styles.sheet} ${styles.reveal}`}
            style={{ opacity: revealOpacity }}
            draggable={false}
          />
        )}
        <div className={styles.gutterStatic} aria-hidden="true" />
        {leaf && (
          <motion.div
            className={styles.gutterDynamic}
            style={{ opacity: gutterOpacity }}
            aria-hidden="true"
          />
        )}
        {leaf && (
          <div className={styles.stage}>
            <TurningLeaf rotate={rotate} leaf={leaf} />
          </div>
        )}
        <button
          type="button"
          className={`${styles.hit} ${styles.hitLeft}`}
          aria-label="Previous spread"
          disabled={!canPrev}
          onClick={() => void go('prev')}
        />
        <button
          type="button"
          className={`${styles.hit} ${styles.hitRight}`}
          aria-label="Next spread"
          disabled={!canNext}
          onClick={() => void go('next')}
        />
        {!view && error && (
          <div className={styles.message}>
            <p>{error}</p>
            <button type="button" className={styles.control} onClick={() => setAttempt((value) => value + 1)}>
              Try again
            </button>
          </div>
        )}
      </div>
      {view && error && (
        <p className={styles.alert} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

function TurningLeaf({
  rotate,
  leaf,
}: {
  rotate: MotionValue<number>
  leaf: Leaf
}) {
  const absRotate = useTransform(rotate, (value) => Math.abs(value))
  const shadowOpacity = useTransform(absRotate, [0, 90, 180], [0.06, 0.24, 0.12])
  const highlightOpacity = useTransform(absRotate, [0, 84, 124, 180], [0, 0.06, 0.1, 0])
  const forward = leaf.direction === 'next'
  const frontAngle = forward ? 90 : 270
  const backAngle = forward ? 270 : 90
  const highlightAngle = forward ? 112 : 248

  return (
    <motion.div
      className={styles.leaf}
      style={{
        rotateY: rotate,
        transformStyle: 'preserve-3d',
        transformOrigin: '50% 50%',
        backfaceVisibility: 'hidden',
      }}
    >
      <div className={`${styles.face} ${styles.faceFront}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={leaf.front} alt="" className={styles.sheet} draggable={false} />
        <motion.div
          className={styles.shade}
          style={{
            opacity: shadowOpacity,
            background: shadowGradient(frontAngle, false),
            maskImage: `url("${leaf.front}")`,
            WebkitMaskImage: `url("${leaf.front}")`,
          }}
        />
        <motion.div
          className={styles.shade}
          style={{
            opacity: highlightOpacity,
            background: highlightGradient(highlightAngle),
            maskImage: `url("${leaf.front}")`,
            WebkitMaskImage: `url("${leaf.front}")`,
          }}
        />
      </div>
      <div className={`${styles.face} ${styles.faceBack}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={leaf.back} alt="" className={styles.sheet} draggable={false} />
        <motion.div
          className={styles.shade}
          style={{
            opacity: shadowOpacity,
            background: shadowGradient(backAngle, true),
            maskImage: `url("${leaf.back}")`,
            WebkitMaskImage: `url("${leaf.back}")`,
          }}
        />
      </div>
    </motion.div>
  )
}
