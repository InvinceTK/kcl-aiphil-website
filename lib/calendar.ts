import { cache } from 'react'
import ical from 'node-ical'
import type { ParameterValue, VEvent } from 'node-ical'

const ZONE = 'Europe/London'
const REVALIDATE_SECONDS = 60 * 15
const PAST_MONTHS = 4
const FUTURE_MONTHS = 8

export type CalendarEvent = {
  id: string
  title: string
  weekday: string
  day: string
  month: string
  time: string
  location: string
  description: string
  href: string | null
  linkLabel: string | null
  upcoming: boolean
  startMs: number
}

export type CalendarFeed = {
  configured: boolean
  name: string
  events: CalendarEvent[]
  error: string | null
}

const emptyFeed = (configured: boolean, error: string | null = null): CalendarFeed => ({
  configured,
  name: '',
  events: [],
  error,
})

function calendarUrl(): { url: string | null; error: string | null } {
  const raw = process.env.GOOGLE_CALENDAR_ICS_URL?.trim()
  if (!raw) return { url: null, error: null }

  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return { url: null, error: 'The calendar address is not a valid link.' }
  }

  const secretFeed = url.protocol === 'https:'
    && url.hostname === 'calendar.google.com'
    && url.pathname.startsWith('/calendar/ical/')
    && url.pathname.endsWith('/basic.ics')

  if (!secretFeed) {
    return {
      url: null,
      error: 'Use the iCal address from Google Calendar settings. It ends in /basic.ics.',
    }
  }

  return { url: url.toString(), error: null }
}

function textOf(value: ParameterValue | string | undefined): string {
  if (!value) return ''
  const raw = typeof value === 'string' ? value : value.val
  return raw.replace(/\r\n/g, '\n').trim()
}

function plainText(value: string): string {
  const text = value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  if (text.length <= 420) return text
  const cut = text.slice(0, 420)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > 280 ? cut.slice(0, lastSpace) : cut).trim()}…`
}

function httpsUrl(value: string | undefined): string | null {
  if (!value) return null
  const match = value.match(/https:\/\/[^\s<>"']+/i)
  if (!match) return null
  try {
    const url = new URL(match[0].replace(/[),.;]+$/, ''))
    return url.protocol === 'https:' ? url.toString() : null
  } catch {
    return null
  }
}

function linkLabel(href: string): string {
  const url = new URL(href)
  if (url.hostname === 'calendar.google.com' || url.hostname === 'www.google.com') {
    return 'Open in Google Calendar'
  }
  return 'Details'
}

function partMap(date: Date): Record<string, string> {
  return Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: ZONE,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date).map(part => [part.type, part.value]),
  )
}

function sameDay(a: Date, b: Date): boolean {
  const left = partMap(a)
  const right = partMap(b)
  return left.day === right.day && left.month === right.month && left.year === right.year
}

function clock(date: Date): string {
  const parts = partMap(date)
  return `${parts.hour}:${parts.minute}`
}

function formatWhen(start: Date, end: Date, allDay: boolean): { month: string; time: string } {
  const startParts = partMap(start)
  const month = startParts.year === partMap(new Date()).year
    ? startParts.month
    : `${startParts.month} ${startParts.year}`

  if (allDay) {
    const last = new Date(end.getTime() - 1)
    if (end.getTime() <= start.getTime() || sameDay(start, last)) {
      return { month, time: 'All day' }
    }
    const endParts = partMap(last)
    return { month, time: `Until ${endParts.day} ${endParts.month}` }
  }

  if (sameDay(start, end)) {
    return { month, time: `${clock(start)}–${clock(end)}` }
  }

  const endParts = partMap(end)
  return { month, time: `${clock(start)} – ${endParts.day} ${endParts.month}, ${clock(end)}` }
}

function toEvent(
  source: VEvent,
  start: Date,
  end: Date,
  allDay: boolean,
  now: number,
): CalendarEvent | null {
  const title = textOf(source.summary)
  if (!title || Number.isNaN(start.getTime())) return null

  const finish = Number.isNaN(end.getTime()) ? start : end
  const when = formatWhen(start, finish, allDay)
  const startParts = partMap(start)
  const href = httpsUrl(source.url) ?? httpsUrl(textOf(source.description))
  const id = `${source.uid}-${start.toISOString()}`

  return {
    id,
    title,
    weekday: startParts.weekday,
    day: startParts.day,
    month: when.month,
    time: when.time,
    location: textOf(source.location),
    description: plainText(textOf(source.description)),
    href,
    linkLabel: href ? linkLabel(href) : null,
    upcoming: finish.getTime() > now,
    startMs: start.getTime(),
  }
}

function instancesBetween(event: VEvent, from: Date, to: Date, now: number): CalendarEvent[] {
  try {
    return ical.expandRecurringEvent(event, { from, to, expandOngoing: true })
      .map(instance => toEvent(
        instance.event,
        instance.start,
        instance.end,
        instance.isFullDay,
        now,
      ))
      .filter((item): item is CalendarEvent => item !== null)
  } catch {
    const start = event.start
    const end = event.end ?? event.start
    if (end <= from || start >= to) return []
    const item = toEvent(event, start, end, event.datetype === 'date', now)
    return item ? [item] : []
  }
}

export const getCalendarFeed = cache(async (): Promise<CalendarFeed> => {
  const { url, error } = calendarUrl()
  if (!url) return emptyFeed(Boolean(process.env.GOOGLE_CALENDAR_ICS_URL?.trim()), error)

  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'text/calendar',
        'User-Agent': 'AIPhiWebsite/1.0',
      },
      next: { revalidate: REVALIDATE_SECONDS, tags: ['google-calendar'] },
      signal: AbortSignal.timeout(8000),
    })

    if (!response.ok) {
      return emptyFeed(true, 'The calendar could not be loaded. It will try again shortly.')
    }

    const data = ical.parseICS(await response.text())
    const name = textOf(data.vcalendar?.['WR-CALNAME'])
    const now = Date.now()
    const from = new Date(now)
    from.setMonth(from.getMonth() - PAST_MONTHS)
    const to = new Date(now)
    to.setMonth(to.getMonth() + FUTURE_MONTHS)

    const events = Object.values(data).flatMap(item => {
      if (!item || !('type' in item) || item.type !== 'VEVENT') return []
      if (item.recurrenceid || item.status === 'CANCELLED') return []
      return instancesBetween(item, from, to, now)
    })

    const seen = new Set<string>()
    const unique = events.filter(event => {
      if (seen.has(event.id)) return false
      seen.add(event.id)
      return true
    })

    unique.sort((a, b) => a.startMs - b.startMs)

    return { configured: true, name, events: unique, error: null }
  } catch {
    return emptyFeed(true, 'The calendar could not be loaded. It will try again shortly.')
  }
})
