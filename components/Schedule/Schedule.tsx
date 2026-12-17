import type { CalendarEvent } from '@/lib/calendar'
import styles from './Schedule.module.css'

type ScheduleProps = {
  events: CalendarEvent[]
  showDescription?: boolean
}

export default function Schedule({ events, showDescription = true }: ScheduleProps) {
  return (
    <ul className={styles.list} role="list">
      {events.map(event => (
        <li key={event.id} className={styles.row}>
          <p className={styles.date}>
            <span className={styles.weekday}>{event.weekday}</span>
            <span className={styles.day}>{event.day}</span>
            <span className={styles.month}>{event.month}</span>
          </p>
          <div className={styles.body}>
            <p className={styles.time}>{event.time}</p>
            <h3 className={styles.title}>{event.title}</h3>
            {event.location ? <p className={styles.location}>{event.location}</p> : null}
            {showDescription && event.description ? (
              <div className={styles.description}>
                {event.description.split('\n').filter(paragraph => paragraph.trim()).map(paragraph => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            ) : null}
            {event.href && event.linkLabel ? (
              <a className={styles.link} href={event.href} target="_blank" rel="noopener noreferrer">
                {event.linkLabel}
              </a>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  )
}
