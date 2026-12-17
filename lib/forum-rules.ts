/**
 * Posting checks for the question forum.
 * The figures live in content/question-conduct.md. Nothing is stored.
 */

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const WEEK = 7 * DAY

export type ForumLimits = {
  perMinute: number
  perHour: number
  perDay: number
  perWeek: number
  strikesBeforeBlacklist: number
}

export const prototypePoster = {
  username: 'Member',
  email: 'you@example.com',
  ip: 'not-connected',
} as const

export type Poster = {
  username: string
  email: string
  ip: string
}

export type PostStamp = {
  email: string
  at: number
}

export type Strike = {
  email: string
  ip: string
  kind: 'rate-limit' | 'conduct'
  at: number
}

export type BlacklistEntry = {
  email: string
  ip: string
  at: number
}

export type Ledger = {
  posts: PostStamp[]
  strikes: Strike[]
  blacklist: BlacklistEntry[]
}

export const emptyLedger: Ledger = {
  posts: [],
  strikes: [],
  blacklist: [],
}

function matches(entry: { email: string; ip: string }, poster: Pick<Poster, 'email' | 'ip'>) {
  return entry.email === poster.email || entry.ip === poster.ip
}

export function isBlacklisted(ledger: Ledger, poster: Pick<Poster, 'email' | 'ip'>) {
  return ledger.blacklist.some(entry => matches(entry, poster))
}

function countSince(posts: PostStamp[], email: string, now: number, windowMs: number) {
  return posts.filter(post => post.email === email && now - post.at < windowMs).length
}

function overLimit(ledger: Ledger, email: string, now: number, limits: ForumLimits) {
  return (
    countSince(ledger.posts, email, now, MINUTE) >= limits.perMinute ||
    countSince(ledger.posts, email, now, HOUR) >= limits.perHour ||
    countSince(ledger.posts, email, now, DAY) >= limits.perDay ||
    countSince(ledger.posts, email, now, WEEK) >= limits.perWeek
  )
}

export function recordStrike(ledger: Ledger, strike: Strike, strikesBeforeBlacklist: number): Ledger {
  const strikes = [...ledger.strikes, strike]
  const against = strikes.filter(item => matches(item, strike))
  const alreadyBanned = isBlacklisted(ledger, strike)
  const blacklist = !alreadyBanned && against.length >= strikesBeforeBlacklist
    ? [...ledger.blacklist, { email: strike.email, ip: strike.ip, at: strike.at }]
    : ledger.blacklist
  return { ...ledger, strikes, blacklist }
}

export function assessPost(ledger: Ledger, poster: Poster, now: number, limits: ForumLimits) {
  if (isBlacklisted(ledger, poster)) {
    return {
      ledger,
      allowed: false,
      notice: 'This email address or network address can no longer post.',
    }
  }

  if (overLimit(ledger, poster.email, now, limits)) {
    const next = recordStrike(ledger, {
      email: poster.email,
      ip: poster.ip,
      kind: 'rate-limit',
      at: now,
    }, limits.strikesBeforeBlacklist)
    const count = next.strikes.filter(item => matches(item, poster)).length
    const banned = isBlacklisted(next, poster)
    return {
      ledger: next,
      allowed: false,
      notice: banned
        ? 'This post is over the limit. The email address and network address can no longer post.'
        : `This post is over the limit. Infringement ${count} of ${limits.strikesBeforeBlacklist}.`,
    }
  }

  return {
    ledger: {
      ...ledger,
      posts: [...ledger.posts, { email: poster.email, at: now }],
    },
    allowed: true,
    notice: '',
  }
}
