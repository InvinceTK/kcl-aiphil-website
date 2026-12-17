import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import { load as yamlLoad } from 'js-yaml'
import { z } from 'zod'

const contentDir = path.join(process.cwd(), 'content')

// ── Schemas ────────────────────────────────────────────────────────────────

export const CommitteeMemberSchema = z.object({
  name: z.string(),
  role: z.string(),
  degree: z.string(),
  photo: z.string(),
})
export type CommitteeMember = z.infer<typeof CommitteeMemberSchema>

export const JournalTeamMemberSchema = z.object({
  name: z.string(),
  role: z.string(),
  photo: z.string(),
})
export type JournalTeamMember = z.infer<typeof JournalTeamMemberSchema>

export const EventFrontmatterSchema = z.object({
  title: z.string(),
  type: z.enum(['debate', 'workshop', 'panel', 'social']),
  date: z.string(),
  location: z.string(),
  speakers: z.array(z.string()).optional().default([]),
  signupUrl: z.string(),
})
export type EventFrontmatter = z.infer<typeof EventFrontmatterSchema>

export const IssueFrontmatterSchema = z.object({
  number: z.number(),
  title: z.string(),
  date: z.string(),
  cover: z.string(),
  pdf: z.string(),
  released: z.boolean(),
})
export type IssueFrontmatter = z.infer<typeof IssueFrontmatterSchema>

export const ProgrammeMediaSchema = z.object({
  kind: z.enum(['image', 'recording']),
  src: z.string().default(''),
  alt: z.string().default(''),
  caption: z.string().default(''),
})
export type ProgrammeMedia = z.infer<typeof ProgrammeMediaSchema>

export const ProgrammePointSchema = z.object({
  label: z.string(),
  body: z.string(),
})

export const ProgrammeFrontmatterSchema = z.object({
  title: z.string(),
  eventType: z.enum(['debate', 'workshop', 'panel', 'social']),
  summary: z.string(),
  order: z.number(),
  points: z.array(ProgrammePointSchema).default([]),
  media: z.array(ProgrammeMediaSchema).default([]),
})
export type ProgrammeFrontmatter = z.infer<typeof ProgrammeFrontmatterSchema>

export const QuestionAnswerSchema = z.object({
  id: z.string(),
  author: z.string(),
  body: z.string().max(500),
  votes: z.number().int().nonnegative(),
})
export type QuestionAnswer = z.infer<typeof QuestionAnswerSchema>

export const QuestionPromptSchema = z.object({
  body: z.string(),
  author: z.string(),
})

export const ArchivedQuestionSchema = z.object({
  slug: z.string(),
  label: z.string(),
  prompt: QuestionPromptSchema,
  answers: z.array(QuestionAnswerSchema),
})
export type ArchivedQuestion = z.infer<typeof ArchivedQuestionSchema>

export const QuestionOfTheWeekSchema = z.object({
  id: z.string(),
  label: z.string(),
  headline: z.string(),
  intro: z.string(),
  prompt: QuestionPromptSchema,
  answers: z.array(QuestionAnswerSchema),
  archive: z.array(ArchivedQuestionSchema).default([]),
})
export type QuestionOfTheWeek = z.infer<typeof QuestionOfTheWeekSchema>

export const ConductTermSchema = z.object({
  label: z.string(),
  body: z.string(),
})

export const QuestionConductSchema = z.object({
  title: z.string(),
  strikes: z.number().int().positive(),
  limits: z.object({
    minute: z.number().int().positive(),
    hour: z.number().int().positive(),
    day: z.number().int().positive(),
    week: z.number().int().positive(),
  }),
  terms: z.array(ConductTermSchema).min(1),
})
export type QuestionConduct = z.infer<typeof QuestionConductSchema> & {
  lede: string
}

// ── Derived types ──────────────────────────────────────────────────────────

export type SiteEvent = EventFrontmatter & {
  slug: string
  body: string
}

export type Issue = IssueFrontmatter

export type Programme = ProgrammeFrontmatter & {
  slug: string
  body: string
}

// ── Loaders ────────────────────────────────────────────────────────────────

export function getCommittee(): CommitteeMember[] {
  const raw = fs.readFileSync(path.join(contentDir, 'committee.yaml'), 'utf8')
  const data = yamlLoad(raw)
  return z.array(CommitteeMemberSchema).parse(data)
}

export function getJournalTeam(): JournalTeamMember[] {
  const raw = fs.readFileSync(path.join(contentDir, 'journal-team.yaml'), 'utf8')
  const data = yamlLoad(raw)
  return z.array(JournalTeamMemberSchema).parse(data)
}

export function getEvents(): SiteEvent[] {
  const dir = path.join(contentDir, 'events')
  if (!fs.existsSync(dir)) return []
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.md'))
  return files.map(file => {
    const raw = fs.readFileSync(path.join(dir, file), 'utf8')
    const { data, content } = matter(raw)
    const frontmatter = EventFrontmatterSchema.parse(data)
    return { ...frontmatter, slug: file.replace('.md', ''), body: content }
  }).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
}

export function getUpcomingEvents(events: SiteEvent[]): SiteEvent[] {
  const now = new Date()
  return events.filter(e => new Date(e.date) >= now)
}

export function getPastEvents(events: SiteEvent[]): SiteEvent[] {
  const now = new Date()
  return events.filter(e => new Date(e.date) < now)
}

export function getProgrammes(): Programme[] {
  const dir = path.join(contentDir, 'programmes')
  if (!fs.existsSync(dir)) return []
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.md'))
  return files.map(file => {
    const raw = fs.readFileSync(path.join(dir, file), 'utf8')
    const { data, content } = matter(raw)
    const frontmatter = ProgrammeFrontmatterSchema.parse(data)
    return { ...frontmatter, slug: file.replace('.md', ''), body: content.trim() }
  }).sort((a, b) => a.order - b.order)
}

export function getProgramme(slug: string): Programme | undefined {
  return getProgrammes().find(p => p.slug === slug)
}

export function getQuestionOfTheWeek(): QuestionOfTheWeek {
  const raw = fs.readFileSync(path.join(contentDir, 'question-of-the-week.yaml'), 'utf8')
  const data = yamlLoad(raw)
  return QuestionOfTheWeekSchema.parse(data)
}

export function getQuestionConduct(): QuestionConduct {
  const raw = fs.readFileSync(path.join(contentDir, 'question-conduct.md'), 'utf8')
  const { data, content } = matter(raw)
  const conduct = QuestionConductSchema.parse(data)
  return { ...conduct, lede: content.trim() }
}

export function getQuestionArchive(): ArchivedQuestion[] {
  return getQuestionOfTheWeek().archive
}

export function getArchivedQuestion(slug: string): ArchivedQuestion | undefined {
  return getQuestionArchive().find(question => question.slug === slug)
}

export function getIssues(): Issue[] {
  const dir = path.join(contentDir, 'issues')
  if (!fs.existsSync(dir)) return []
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.md'))
  return files.map(file => {
    const raw = fs.readFileSync(path.join(dir, file), 'utf8')
    const { data } = matter(raw)
    return IssueFrontmatterSchema.parse(data)
  }).sort((a, b) => a.number - b.number)
}
