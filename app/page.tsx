import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { siteConfig } from '@/site.config'
import { getCommittee, getProgrammes } from '@/lib/content'
import { getCalendarFeed } from '@/lib/calendar'
import Schedule from '@/components/Schedule/Schedule'
import Gear from '@/components/Gear/Gear'
import Ticker from '@/components/Ticker/Ticker'
import Button from '@/components/Button/Button'
import SectionLabel from '@/components/SectionLabel/SectionLabel'
import StatBlock from '@/components/StatBlock/StatBlock'
import Carousel from '@/components/Carousel/Carousel'
import styles from './home.module.css'

export const metadata: Metadata = {
  title: `AIΦ — ${siteConfig.fullName}`,
  description: siteConfig.description,
}

const activityImages: Record<string, string> = {
  debates: '/images/home/debate.jpeg',
  workshops: '/images/home/workshop.jpeg',
  panels: '/images/home/panel.png',
  socials: '/images/home/social.jpg',
}

const fields = [
  ['Law',          'Moral questions raised by AI systems capable of independent decision-making.'],
  ['Politics',     'Whether regulation can keep pace with a technology that develops faster than legislation.'],
  ['Economics',    'Effects on labour markets and inequality as intelligence becomes an automatable resource.'],
  ['Art & Culture','Whether AI output can be creative, and implications for authorship.'],
  ['History',      'How this period compares to previous technological transformations.'],
] as const

export default async function Home() {
  const committee = getCommittee()
  const upcoming = (await getCalendarFeed()).events.filter(event => event.upcoming).slice(0, 3)
  const activities = [
    ...getProgrammes().map(programme => ({
      label: programme.title,
      description: programme.summary,
      image: activityImages[programme.slug],
      href: `/${programme.slug}`,
    })),
    {
      label: 'Fellowship',
      description: 'Guiding members towards real experience in AI safety.',
      image: '/images/home/fellowship.jpg',
      href: '/fellowship',
    },
    {
      label: '[UP] Journal',
      description: 'Open to all who want to write about AI and Philosophy.',
      image: '/images/journal/cover-current.jpeg',
      href: '/journal',
    },
  ]

  return (
    <>
      {/* ── 1. Hero ──────────────────────────────────────────── */}
      <section className={styles.hero} aria-label="Hero">
        {/* Photo: greyscale, heavy dark overlay */}
        <div className={styles.heroPhotoWrap} aria-hidden="true">
          <Image
            src="/images/home/bush-house.jpg"
            alt=""
            fill
            className={styles.heroPhoto}
            priority
            sizes="100vw"
          />
          <div className={styles.heroOverlay} />
        </div>

        {/* Vertical frame rules */}
        <div className={styles.frameL} aria-hidden="true" />
        <div className={styles.frameR} aria-hidden="true" />

        {/* Content */}
        <div className={styles.heroContent}>
          <p className={styles.heroEyebrow}>
            King&apos;s Artificial Intelligence and Philosophy Society
          </p>
          {/* TODO: headline to be approved by committee */}
          <h1 className={styles.heroHeadline}>
            Thinking about<br />
            the machines<br />
            we&apos;ll live with.
          </h1>
          <div className={styles.heroCtas}>
            <Button variant="solid" href={siteConfig.membershipUrl} external>Join now</Button>
            <Link href="/events" className={styles.heroLink}>
              <svg className={styles.heroIcon} viewBox="0 0 16 16" aria-hidden="true">
                <rect x="1.5" y="2.5" width="13" height="12" fill="none" stroke="currentColor" strokeWidth="1.25" />
                <path d="M1.5 6.5h13M5 1.5v2.5M11 1.5v2.5" fill="none" stroke="currentColor" strokeWidth="1.25" />
              </svg>
              Schedule
            </Link>
          </div>
        </div>

        {/* Gear: rises from bottom-right, scroll-driven rotation */}
        <div className={styles.heroGear} aria-hidden="true">
          <Gear
            size={900}
            color="var(--paper)"
            teeth={11}
            scrollRotate
          />
        </div>
      </section>

      {/* ── 2. Ticker band ───────────────────────────────────── */}
      <div className={styles.tickerBand} aria-hidden="true">
        <Ticker
          words={['Debate', 'Workshops', 'Panels', 'Events', 'Fellowship', 'Unprompted']}
          speed={35}
        />
      </div>

      {/* ── 3. Who are we ────────────────────────────────────── */}
      <section className={styles.whoSection} aria-labelledby="who-heading">
        <div className={styles.container}>
          <SectionLabel>Who we are</SectionLabel>

          {/* Row A: image left, text right */}
          <div className={styles.zigzagA}>
            <div className={styles.whoImgWrap} aria-hidden="true">
              <Image
                src="/images/other/athens-school.jpg"
                alt=""
                fill
                className={styles.whoImg}
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            </div>
            <div className={styles.whoText}>
              <h2 id="who-heading" className={styles.whoHeadline}>
                A student-led forum for AI and philosophy.
              </h2>
              <p className={styles.whoBody}>
                Artificial intelligence may be the most powerful tool ever made, and the full extent of its benefits and risks is yet to be discovered. We believe it is just as important to question how we should think about this technology, what it means for our values, and how we ought to use it. Since our founding, we have built a community of over 580 members, hosted events with more than 100 attendees on average, and brought speakers including David Leslie, Jack Stilgoe and Philip Treleaven to King&apos;s.
              </p>
            </div>
          </div>

          {/* Row B: text left, placeholder right */}
          <div className={styles.zigzagB}>
            <div className={styles.whoText}>
              <h3 className={styles.whoSubhead}>Where we see AI</h3>
              <ul className={styles.fieldList} role="list">
                {fields.map(([field, desc]) => (
                  <li key={field} className={styles.fieldItem}>
                    <span className={styles.fieldLabel}>{field}</span>
                    <span className={styles.fieldDesc}>{desc}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className={styles.whoImgWrap} aria-hidden="true">
              <Image
                src="/images/other/death-socrates.jpg"
                alt=""
                fill
                className={styles.whoImg}
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ── 4. What do we do ─────────────────────────────────── */}
      <section className={styles.whatSection} aria-labelledby="what-heading">
        <div className={styles.container}>
          <SectionLabel>What we do</SectionLabel>
          <h2 id="what-heading" className={styles.whatHeadline}>
            What do<br />we do
          </h2>
        </div>
        <Carousel label="Our activities">
          {activities.map((a) => (
            <Link key={a.label} href={a.href} className={styles.activityCard} role="listitem">
              {a.image ? (
                <Image
                  src={a.image}
                  alt=""
                  fill
                  className={styles.activityImg}
                  sizes="(max-width: 768px) 90vw, 33vw"
                />
              ) : null}
              <div className={styles.activityOverlay} aria-hidden="true" />
              <p className={styles.activityName}>{a.label}</p>
              <p className={styles.activityDesc}>{a.description}</p>
            </Link>
          ))}
        </Carousel>
      </section>

      {/* ── 5. The team ──────────────────────────────────────── */}
      {/* <section className={styles.teamSection} aria-labelledby="team-heading">
        <div className={styles.container}>
          <SectionLabel>The committee</SectionLabel>
          <h2 id="team-heading" className={styles.teamHeadline}>The team</h2>
          <div className={styles.teamGrid}>
            {committee.map((member) => (
              <div key={member.role} className={styles.teamCard}>
                <div className={styles.teamPhoto} aria-hidden="true">
                  <span className={styles.teamInitial}>
                    {member.role.charAt(0)}
                  </span>
                </div>
                <p className={styles.teamRole}>{member.role}</p>
                <p className={styles.teamName}>{member.name}</p>
              </div>
            ))}
          </div>
        </div>
      </section> */}

      {/* ── 6. Proof strip ───────────────────────────────────── */}
      <section className={styles.proofStrip} aria-label="Achievements">
        <div className={styles.container}>
          <div className={styles.proofGrid}>
            <StatBlock
              value="Initiative of the Year"
              label="KCL 2026"
            />
            <StatBlock
              value="100+"
              label="Average attendance per event"
            />
            <StatBlock
              value="580+"
              label="Members and growing"
            />
          </div>
        </div>
      </section>

      {upcoming.length > 0 && (
        <section className={styles.scheduleSection} aria-labelledby="schedule-heading">
          <div className={styles.container}>
            <div className={styles.scheduleHeader}>
              <div>
                <SectionLabel>Society calendar</SectionLabel>
                <h2 id="schedule-heading" className={styles.scheduleHeadline}>Coming up</h2>
              </div>
              <Link href="/events" className={styles.scheduleAll}>Full schedule</Link>
            </div>
            <Schedule events={upcoming} showDescription={false} />
          </div>
        </section>
      )}

      {/* ── 7. Join CTA ──────────────────────────────────────── */}
      <section className={styles.joinSection} aria-labelledby="join-heading">
        <div className={styles.frameL} aria-hidden="true" />
        <div className={styles.frameR} aria-hidden="true" />
        <div className={styles.joinInner}>
          <p className={styles.joinEyebrow}>Membership</p>
          <h2 id="join-heading" className={styles.joinHeadline}>
            Membership<br />is now open.
          </h2>
          <p className={styles.joinTagline}>
            Join a community of over 580 members at King&apos;s College London engaging seriously with the questions that artificial intelligence raises for humanity, values and society.
          </p>
          <Button variant="solid" href={siteConfig.membershipUrl} external>Join now</Button>
        </div>
      </section>
    </>
  )
}
