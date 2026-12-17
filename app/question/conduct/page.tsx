import type { Metadata } from 'next'
import Link from 'next/link'
import SectionLabel from '@/components/SectionLabel/SectionLabel'
import { getQuestionConduct } from '@/lib/content'
import styles from '../question.module.css'
import terms from '@/components/QuestionForum/QuestionForum.module.css'

export const metadata: Metadata = {
  title: 'Conditions',
  description: 'Who may answer the question of the week, and what follows when a post breaks the conditions.',
  robots: { index: false },
}

export default function QuestionConductPage() {
  const conduct = getQuestionConduct()

  return (
    <>
      <section className={styles.hero} aria-labelledby="conduct-heading">
        <div className={styles.heroInner}>
          <SectionLabel>Question of the Week</SectionLabel>
          <h1 id="conduct-heading" className={styles.headline}>{conduct.title}</h1>
          {conduct.lede ? <p className={styles.intro}>{conduct.lede}</p> : null}
          <div className={styles.heroLinks}>
            <Link href="/question" className={styles.archiveLink}>This week</Link>
            <Link href="/question/archive" className={styles.archiveLink}>Archive</Link>
          </div>
        </div>
      </section>
      <section className={terms.conditions} aria-label={conduct.title} data-theme="paper">
        <dl className={terms.terms}>
          {conduct.terms.map(term => (
            <div key={term.label} className={terms.term}>
              <dt className={terms.termLabel}>{term.label}</dt>
              <dd className={terms.termBody}>{term.body}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  )
}
