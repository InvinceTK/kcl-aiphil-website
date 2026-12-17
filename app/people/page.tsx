import type { Metadata } from 'next'
import Image from 'next/image'
import SectionLabel from '@/components/SectionLabel/SectionLabel'
import { getCommittee } from '@/lib/content'
import styles from './people.module.css'

export const metadata: Metadata = {
  title: 'People',
  description:
    'The committee of King\'s Artificial Intelligence and Philosophy Society.',
}

export default function PeoplePage() {
  const committee = getCommittee()

  return (
    <>
      <section className={styles.hero} aria-labelledby="people-heading">
        <div className={styles.heroInner}>
          <SectionLabel>The committee</SectionLabel>
          <h1 id="people-heading" className={styles.headline}>People</h1>
          <p className={styles.summary}>
            The students who organise King&apos;s Artificial Intelligence and Philosophy Society.
          </p>
        </div>
      </section>

      <section className={styles.listSection} aria-labelledby="committee-heading">
        <div className={styles.inner}>
          <SectionLabel>This year</SectionLabel>
          <h2 id="committee-heading" className={styles.sectionHeading}>Committee</h2>
          <ul className={styles.grid} role="list">
            {committee.map((member) => (
              <li key={member.name} className={styles.card}>
                <div className={styles.photo}>
                  {member.photo ? (
                    <Image
                      src={member.photo}
                      alt=""
                      fill
                      sizes="(max-width: 800px) 50vw, 33vw"
                      className={styles.photoImg}
                    />
                  ) : null}
                </div>
                {member.role ? <p className={styles.role}>{member.role}</p> : null}
                <p className={styles.name}>{member.name}</p>
                <p className={styles.degree}>{member.degree}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  )
}
