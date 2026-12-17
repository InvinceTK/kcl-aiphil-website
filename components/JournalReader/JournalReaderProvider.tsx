'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import MagazineViewer from './MagazineViewer'

export type ReadableIssue = {
  number: number
  title: string
  src: string
}

type JournalReaderContextValue = {
  openIssue: (issue: ReadableIssue) => void
}

const JournalReaderContext = createContext<JournalReaderContextValue | null>(null)

export function JournalReaderProvider({ children }: { children: ReactNode }) {
  const [issue, setIssue] = useState<ReadableIssue | null>(null)
  const returnFocus = useRef<HTMLElement | null>(null)

  const openIssue = useCallback((next: ReadableIssue) => {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setIssue(next)
  }, [])

  const closeIssue = useCallback(() => {
    setIssue(null)
    const target = returnFocus.current
    returnFocus.current = null
    requestAnimationFrame(() => target?.focus())
  }, [])

  useEffect(() => {
    if (!issue) return
    const previousBody = document.body.style.overflow
    const previousHtml = document.documentElement.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousBody
      document.documentElement.style.overflow = previousHtml
    }
  }, [issue])

  const value = useMemo(() => ({ openIssue }), [openIssue])

  return (
    <JournalReaderContext.Provider value={value}>
      {children}
      {issue ? <MagazineViewer issue={issue} onClose={closeIssue} /> : null}
    </JournalReaderContext.Provider>
  )
}

export function useJournalReader() {
  const context = useContext(JournalReaderContext)
  if (!context) {
    throw new Error('useJournalReader must be used within JournalReaderProvider')
  }
  return context
}
