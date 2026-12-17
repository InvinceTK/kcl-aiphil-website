import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import SectionLabel from '@/components/SectionLabel/SectionLabel'
import QuestionForum from '@/components/QuestionForum/QuestionForum'
import { getArchivedQuestion, getQuestionArchive } from '@/lib/content'
import styles from '../question.module.css'

type ArchivedQuestionPageProps = {
  params: Promise<{ slug: string }>
}

export function generateStaticParams() {
  return getQuestionArchive().map(question => ({ slug: question.slug }))
}

export async function generateMetadata({ params }: ArchivedQuestionPageProps): Promise<Metadata> {
  const { slug } = await params
  const question = getArchivedQuestion(slug)
  return {
    title: question ? question.label : 'Question',
    robots: { index: false },
  }
}

export default async function ArchivedQuestionPage({ params }: ArchivedQuestionPageProps) {
  const { slug } = await params
  const question = getArchivedQuestion(slug)
  if (!question) notFound()

  return (
    <>
      <section className={styles.hero} aria-labelledby="archived-heading">
        <div className={styles.heroInner}>
          <SectionLabel>Archive</SectionLabel>
          <h1 id="archived-heading" className={`${styles.headline} ${styles.dateHeadline}`}>{question.label}</h1>
          <div className={styles.heroLinks}>
            <Link href="/question" className={styles.archiveLink}>This week</Link>
            <Link href="/question/archive" className={styles.archiveLink}>Archive</Link>
          </div>
        </div>
      </section>
      <QuestionForum
        key={question.slug}
        question={question}
        kicker="Closed"
        closed
      />
    </>
  )
}
