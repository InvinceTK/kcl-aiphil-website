import type { Metadata } from 'next'
import SectionLabel from '@/components/SectionLabel/SectionLabel'
import Schedule from '@/components/Schedule/Schedule'
import { getCalendarFeed } from '@/lib/calendar'
import styles from './events.module.css'

export const metadata: Metadata = {
  title: 'Events',
  description:
    'Upcoming debates, workshops, panels and socials from the AIΦ calendar.',
}

export default async function EventsPage() {
  const feed = await getCalendarFeed()
  const upcoming = feed.events.filter(event => event.upcoming)
  const past = feed.events.filter(event => !event.upcoming).reverse()

  return (
    <>
      <section className={styles.hero} aria-labelledby="events-heading">
        <div className={styles.heroInner}>
          <SectionLabel>Society calendar</SectionLabel>
          <h1 id="events-heading" className={styles.headline}>Schedule</h1>
          <p className={styles.summary}>
            Dates come from the society&apos;s Google Calendar. Add an event there and it appears here on its own.
          </p>
          {feed.name ? <p className={styles.source}>Synced from {feed.name}</p> : null}
        </div>
      </section>

      <section className={styles.listSection} aria-labelledby="upcoming-heading">
        <div className={styles.inner}>
          <SectionLabel>Coming up</SectionLabel>
          <h2 id="upcoming-heading" className={styles.sectionHeading}>Upcoming</h2>
          {feed.error ? (
            <p className={styles.note}>{feed.error}</p>
          ) : !feed.configured ? (
            <p className={styles.note}>The schedule will appear here once the society calendar is connected.</p>
          ) : upcoming.length === 0 ? (
            <p className={styles.note}>Nothing is scheduled in the coming months.</p>
          ) : (
            <Schedule events={upcoming} />
          )}
        </div>
      </section>

      {past.length > 0 && (
        <section className={styles.pastSection} aria-labelledby="past-heading">
          <div className={styles.inner}>
            <SectionLabel>Already held</SectionLabel>
            <h2 id="past-heading" className={styles.sectionHeading}>Recent</h2>
            <Schedule events={past} />
          </div>
        </section>
      )}
    </>
  )
}
