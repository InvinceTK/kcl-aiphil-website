'use client'

import type { ReactNode } from 'react'
import Button from '@/components/Button/Button'
import { useJournalReader, type ReadableIssue } from './JournalReaderProvider'

export function OpenIssueButton({
  issue,
  className,
  ariaLabel,
  children,
}: {
  issue: ReadableIssue
  className?: string
  ariaLabel: string
  children: ReactNode
}) {
  const { openIssue } = useJournalReader()
  return (
    <button type="button" className={className} aria-label={ariaLabel} onClick={() => openIssue(issue)}>
      {children}
    </button>
  )
}

export function ReadIssueButton({
  issue,
  children,
}: {
  issue: ReadableIssue
  children: ReactNode
}) {
  const { openIssue } = useJournalReader()
  return (
    <Button variant="outline" onClick={() => openIssue(issue)}>
      {children}
    </Button>
  )
}
