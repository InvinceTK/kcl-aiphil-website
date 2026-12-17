import Image from 'next/image'
import Link from 'next/link'
import SectionLabel from '@/components/SectionLabel/SectionLabel'
import { getEvents, type Programme as ProgrammeData, type ProgrammeMedia } from '@/lib/content'
import styles from './Programme.module.css'

type ProgrammeProps = {
  programme: ProgrammeData
  programmes: ProgrammeData[]
}

function paragraphs(body: string): string[] {
  return body.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)
}

function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function MediaSlot({ slot }: { slot: ProgrammeMedia }) {
  const label = slot.kind === 'recording' ? 'Recording' : 'Photograph'
  const src = slot.src.trim()

  if (!src) {
    return (
      <figure className={styles.figure}>
        <div className={styles.frame} role="img" aria-label={`${label} not yet added`}>
          <span className={styles.frameLabel} aria-hidden="true">{label}</span>
        </div>
      </figure>
    )
  }

  if (slot.kind === 'recording') {
    return (
      <figure className={styles.figure}>
        <a
          className={styles.recording}
          href={src}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className={styles.frameLabel}>{slot.caption || 'Watch recording'}</span>
          <span className={styles.recordingHint} aria-hidden="true">↗</span>
        </a>
      </figure>
    )
  }

  const external = src.startsWith('http')

  return (
    <figure className={styles.figure}>
      <div className={styles.frame}>
        {external ? (
          // Remote files are not run through the image optimizer until a media host is configured.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={slot.alt} className={styles.photo} />
        ) : (
          <Image
            src={src}
            alt={slot.alt}
            fill
            className={styles.photo}
            sizes="(max-width: 800px) 100vw, 30vw"
          />
        )}
      </div>
      {slot.caption ? <figcaption className={styles.caption}>{slot.caption}</figcaption> : null}
    </figure>
  )
}

export default function Programme({ programme, programmes }: ProgrammeProps) {
  const sessions = getEvents().filter(
    event => event.type === programme.eventType && !event.title.startsWith('TODO'),
  )

  return (
    <>
      <section className={styles.hero} aria-labelledby="programme-heading">
        <div className={styles.heroInner}>
          <SectionLabel>What we do</SectionLabel>
          <h1 id="programme-heading" className={styles.headline}>{programme.title}</h1>
          <p className={styles.summary}>{programme.summary}</p>
          <nav aria-label="Programmes">
            <ul className={styles.switcher} role="list">
              {programmes.map(item => (
                <li key={item.slug}>
                  <Link
                    href={`/${item.slug}`}
                    className={styles.switchLink}
                    aria-current={item.slug === programme.slug ? 'page' : undefined}
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>

      <section className={styles.essay} aria-label="About this programme">
        <div className={styles.essayGrid}>
          <div className={styles.prose}>
            {paragraphs(programme.body).map(paragraph => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          {programme.points.length > 0 && (
            <ol className={styles.points}>
              {programme.points.map(point => (
                <li key={point.label} className={styles.point}>
                  <p className={styles.pointLabel}>{point.label}</p>
                  <p className={styles.pointBody}>{point.body}</p>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <section className={styles.record} aria-labelledby="media-heading">
        <div className={styles.sectionInner}>
          <SectionLabel>From the room</SectionLabel>
          <h2 id="media-heading" className={styles.sectionHeading}>Media</h2>
          <ul className={styles.mediaGrid} role="list">
            {programme.media.map((slot, index) => (
              <li key={`${slot.kind}-${index}`}>
                <MediaSlot slot={slot} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={styles.sessions} aria-labelledby="sessions-heading">
        <div className={styles.sectionInner}>
          <SectionLabel>Sessions</SectionLabel>
          <h2 id="sessions-heading" className={styles.sectionHeading}>What has happened</h2>
          {sessions.length === 0 ? (
            <p className={styles.empty}>
              Notes from past evenings will gather here.
            </p>
          ) : (
            <ul className={styles.sessionList} role="list">
              {sessions.map(session => (
                <li key={session.slug} className={styles.session}>
                  <p className={styles.sessionDate}>{formatDate(session.date)}</p>
                  <div>
                    <p className={styles.sessionTitle}>{session.title}</p>
                    <p className={styles.sessionMeta}>{session.location}</p>
                    {session.body.trim() ? <p className={styles.sessionBody}>{session.body.trim()}</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  )
}
