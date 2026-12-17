import type { Metadata } from 'next'
import Link from 'next/link'
import SectionLabel from '@/components/SectionLabel/SectionLabel'
import QuestionForum from '@/components/QuestionForum/QuestionForum'
import { getQuestionConduct, getQuestionOfTheWeek } from '@/lib/content'
import styles from './question.module.css'

export const metadata: Metadata = {
  title: 'Question of the Week',
  description:
    'The AIΦ question of the week. One prompt, one answer, ranked by upvotes.',
  robots: { index: false },
}

export default function QuestionPage() {
  const question = getQuestionOfTheWeek()
  const conduct = getQuestionConduct()

  return (
    <>
      <section className={styles.hero} aria-labelledby="question-heading">
        <div className={styles.heroInner}>
          <SectionLabel>Weekly question</SectionLabel>
          <h1 id="question-heading" className={styles.headline}>
            {question.headline}
          </h1>
          <p className={styles.intro}>{question.intro}</p>
          <div className={styles.heroLinks}>
            <Link href="/question/archive" className={styles.archiveLink}>Archive</Link>
            <Link href="/question/conduct" className={styles.archiveLink}>Conditions</Link>
          </div>
        </div>
      </section>
      <QuestionForum
        key="current"
        question={question}
        conduct={conduct}
        storageKey={question.id}
        kicker={question.label}
      />
    </>
  )
}
