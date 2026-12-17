'use client'

import { useState, useSyncExternalStore } from 'react'
import type { QuestionAnswer, QuestionConduct } from '@/lib/content'
import {
  assessPost,
  emptyLedger,
  isBlacklisted,
  prototypePoster,
  type ForumLimits,
  type Ledger,
} from '@/lib/forum-rules'
import styles from './QuestionForum.module.css'

const LIMIT = 500
const USERNAME = /^[A-Za-z0-9][A-Za-z0-9._-]{1,23}$/

type ForumAnswer = QuestionAnswer & { mine?: boolean }

type Saved = {
  username: string
  upvoted: string[]
  draft: string
  posted: string | null
}

const emptySaved: Saved = { username: '', upvoted: [], draft: '', posted: null }

function currentTime() {
  return Date.now()
}

const listeners = new Set<() => void>()

function subscribe(callback: () => void) {
  listeners.add(callback)
  return () => listeners.delete(callback)
}

function readSaved(key: string | undefined) {
  if (!key) return ''
  return localStorage.getItem(key) ?? ''
}

function writeSaved(key: string, value: Saved) {
  localStorage.setItem(key, JSON.stringify(value))
  listeners.forEach(listener => listener())
}

function parseSaved(raw: string): Saved {
  if (!raw) return emptySaved
  try {
    const parsed = JSON.parse(raw) as Saved
    if (!parsed || !Array.isArray(parsed.upvoted)) return emptySaved
    return {
      username: typeof parsed.username === 'string' ? parsed.username : '',
      upvoted: parsed.upvoted.filter(id => typeof id === 'string'),
      draft: typeof parsed.draft === 'string' ? parsed.draft : '',
      posted: typeof parsed.posted === 'string' ? parsed.posted : null,
    }
  } catch {
    return emptySaved
  }
}

type QuestionForumProps = {
  question: {
    prompt: { body: string; author: string }
    answers: QuestionAnswer[]
  }
  storageKey?: string
  conduct?: QuestionConduct
  kicker?: string
  closed?: boolean
}

export default function QuestionForum({
  question,
  storageKey,
  conduct,
  kicker = 'This week',
  closed = false,
}: QuestionForumProps) {
  const raw = useSyncExternalStore(
    subscribe,
    () => readSaved(storageKey),
    () => '',
  )
  const saved = parseSaved(raw)
  const [ledger, setLedger] = useState<Ledger>(emptyLedger)
  const [notice, setNotice] = useState('')
  const banned = isBlacklisted(ledger, prototypePoster)
  const name = saved.username.trim()
  const nameOk = USERNAME.test(name)
  const draft = saved.draft

  const limits: ForumLimits | null = conduct
    ? {
        perMinute: conduct.limits.minute,
        perHour: conduct.limits.hour,
        perDay: conduct.limits.day,
        perWeek: conduct.limits.week,
        strikesBeforeBlacklist: conduct.strikes,
      }
    : null

  const voted = new Set(saved.upvoted)
  const answers: ForumAnswer[] = [
    ...question.answers.map(answer => ({
      ...answer,
      votes: answer.votes + (voted.has(answer.id) ? 1 : 0),
    })),
    ...(saved.posted !== null && nameOk
      ? [{
          id: 'you',
          author: name,
          body: saved.posted,
          votes: voted.has('you') ? 1 : 0,
          mine: true as const,
        }]
      : []),
  ]
  const mine = answers.find(answer => answer.mine)
  const ranked = [...answers].sort((a, b) => b.votes - a.votes || a.author.localeCompare(b.author))
  const remaining = LIMIT - draft.length

  function update(next: Partial<Saved>) {
    if (!storageKey) return
    writeSaved(storageKey, { ...saved, ...next })
  }

  const canSubmit = nameOk && draft.trim().length > 0 && draft.length <= LIMIT && !banned

  function toggleVote(id: string) {
    const next = new Set(saved.upvoted)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    update({ upvoted: [...next] })
  }

  function submitAnswer() {
    const body = draft.trim()
    if (!body || body.length > LIMIT || !nameOk || !storageKey) return

    if (!mine) {
      const decision = limits
        ? assessPost(ledger, { ...prototypePoster, username: name }, currentTime(), limits)
        : { ledger, allowed: true, notice: '' }
      setLedger(decision.ledger)
      if (!decision.allowed) {
        setNotice(decision.notice)
        return
      }
    }

    update({ username: name, posted: body })
    setNotice(mine ? 'Answer updated.' : 'Answer posted.')
  }

  return (
    <div className={styles.forum} data-theme="paper">
      <article className={styles.prompt} aria-labelledby="prompt-heading">
        <p className={styles.kicker}>{kicker}</p>
        <h2 id="prompt-heading" className={styles.promptBody}>{question.prompt.body}</h2>
        <p className={styles.byline}>Posted by {question.prompt.author}</p>
      </article>

      <section className={styles.answers} aria-labelledby="answers-heading">
        <h2 id="answers-heading" className={styles.sectionTitle}>Answers</h2>
        <ol className={styles.list}>
          {ranked.map(answer => {
            const pressed = voted.has(answer.id)
            return (
              <li key={answer.id} className={styles.answer}>
                {closed ? (
                  <div className={styles.voteStatic} aria-label={`${answer.votes} ${answer.votes === 1 ? 'vote' : 'votes'}`}>
                    <span className={styles.count}>{answer.votes}</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={`${styles.vote} ${pressed ? styles.voteOn : ''}`}
                    aria-pressed={pressed}
                    aria-label={`${pressed ? 'Remove upvote from' : 'Upvote'} answer by ${answer.author}. ${answer.votes} ${answer.votes === 1 ? 'vote' : 'votes'}.`}
                    onClick={() => toggleVote(answer.id)}
                  >
                    <svg className={styles.chevron} viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M3 10.5 L8 5.5 L13 10.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    </svg>
                    <span className={styles.count}>{answer.votes}</span>
                  </button>
                )}
                <div className={styles.answerBody}>
                  <p className={styles.text}>{answer.body}</p>
                  <p className={styles.author}>{answer.author}</p>
                </div>
              </li>
            )
          })}
        </ol>
      </section>

      {closed ? (
        <p className={styles.closedNote}>
          This question is closed. The ranking is as it stood when the week ended.
        </p>
      ) : (
        <form
          className={styles.composer}
          onSubmit={event => {
            event.preventDefault()
            submitAnswer()
          }}
        >
          <h2 className={styles.sectionTitle}>Your answer</h2>
          <label htmlFor="username" className={styles.srOnly}>Username</label>
          <input
            id="username"
            className={styles.nameField}
            value={saved.username}
            autoComplete="nickname"
            maxLength={24}
            placeholder="Username"
            disabled={banned}
            onChange={event => update({ username: event.target.value })}
          />
          {saved.username.trim().length > 0 && !nameOk ? (
            <p className={styles.hint}>Use 2–24 letters or numbers.</p>
          ) : null}
          <label htmlFor="answer" className={styles.srOnly}>Answer</label>
          <textarea
            id="answer"
            className={styles.field}
            maxLength={LIMIT}
            rows={5}
            value={draft}
            placeholder="One answer, 500 characters."
            disabled={banned}
            onChange={event => update({ draft: event.target.value })}
          />
          <div className={styles.composerRow}>
            <p className={styles.countLabel} aria-live="polite">
              {remaining} characters left
            </p>
            <button type="submit" className={styles.submit} disabled={!canSubmit}>
              {mine ? 'Update answer' : 'Post answer'}
            </button>
          </div>
          {notice ? <p className={styles.notice} role="status">{notice}</p> : null}
        </form>
      )}
    </div>
  )
}
