import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Programme from '@/components/Programme/Programme'
import { getProgramme, getProgrammes } from '@/lib/content'

export const dynamicParams = false

export function generateStaticParams() {
  return getProgrammes().map(programme => ({ programme: programme.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ programme: string }>
}): Promise<Metadata> {
  const { programme: slug } = await params
  const programme = getProgramme(slug)
  if (!programme) return {}
  return {
    title: programme.title,
    description: programme.summary,
  }
}

export default async function ProgrammePage({
  params,
}: {
  params: Promise<{ programme: string }>
}) {
  const { programme: slug } = await params
  const programme = getProgramme(slug)
  if (!programme) notFound()
  return <Programme programme={programme} programmes={getProgrammes()} />
}
