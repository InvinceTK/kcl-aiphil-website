import type { Metadata } from 'next'
import Link from 'next/link'
import SectionLabel from '@/components/SectionLabel/SectionLabel'
import { getQuestionArchive } from '@/lib/content'
import styles from '../question.module.css'

export const metadata: Metadata = {
  title: 'Question archive',
  description: 'Past questions of the week. Closed prompts stay readable.',
  robots: { index: false },
}

export default function QuestionArchivePage() {
  const archive = getQuestionArchive()

  return (
    <>
      <section className={styles.hero} aria-labelledby="archive-heading">
        <div className={styles.heroInner}>
          <SectionLabel>Question of the Week</SectionLabel>
          <h1 id="archive-heading" className={styles.headline}>Archive</h1>
          <p className={styles.intro}>
            Past questions stay readable. Answering and voting stop when the week closes.
          </p>
          <div className={styles.heroLinks}>
            <Link href="/question" className={styles.archiveLink}>This week</Link>
          </div>
        </div>
      </section>
      <section className={styles.archive} aria-label="Past questions" data-theme="paper">
        <div className={styles.archiveInner}>
          <ol className={styles.list}>
            {archive.map(question => (
              <li key={question.slug}>
                <Link href={`/question/${question.slug}`} className={styles.row}>
                  <span className={styles.rowDate}>{question.label}</span>
                  <span className={styles.rowPrompt}>{question.prompt.body}</span>
                  <span className={styles.rowMeta}>
                    {question.answers.length} {question.answers.length === 1 ? 'answer' : 'answers'}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  )
}
