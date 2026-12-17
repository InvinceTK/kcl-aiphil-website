import Link from 'next/link'
import Image from 'next/image'
import { siteConfig } from '@/site.config'
import { getProgrammes } from '@/lib/content'
import styles from './Footer.module.css'

const pageLinks = [
  { href: '/events',     label: 'Events',     external: false },
  { href: '/people',     label: 'People',     external: false },
  { href: '/question',   label: 'Question',   external: false },
  { href: '/fellowship', label: 'Fellowship', external: false },
  { href: '/journal',    label: 'Journal',    external: false },
]

export default function Footer() {
  const navLinks = [
    { href: '/', label: 'Home', external: false },
    ...getProgrammes().map(programme => ({
      href: `/${programme.slug}`,
      label: programme.title,
      external: false,
    })),
    ...pageLinks,
    { href: siteConfig.membershipUrl, label: 'Join', external: true },
  ]

  return (
    <footer className={styles.footer} role="contentinfo">
      <div className={styles.rule} aria-hidden="true" />
      <div className={styles.inner}>
        <div className={styles.brand}>
          <Link href="/" aria-label="AIΦ — Home">
            <Image
              src="/logo-white.png"
              alt="AIΦ"
              width={64}
              height={36}
              style={{ height: 'auto' }}
            />
          </Link>
          <p className={styles.fullName}>{siteConfig.fullName}</p>
        </div>

        <nav className={styles.nav} aria-label="Footer navigation">
          <ul role="list" className={styles.navList}>
            {navLinks.map(({ href, label, external }) => (
              <li key={href}>
                {external
                  ? <a href={href} className={styles.navLink} target="_blank" rel="noopener noreferrer">{label}</a>
                  : <Link href={href} className={styles.navLink}>{label}</Link>
                }
              </li>
            ))}
          </ul>
        </nav>

        <div className={styles.socials}>
          <a
            href={siteConfig.socials.instagram}
            className={styles.socialLink}
            target="_blank"
            rel="noopener noreferrer"
          >
            Instagram
          </a>
          <a
            href={siteConfig.socials.linkedin}
            className={styles.socialLink}
            target="_blank"
            rel="noopener noreferrer"
          >
            LinkedIn
          </a>
          <a
            href={`mailto:${siteConfig.socials.email}`}
            className={styles.socialLink}
          >
            Email
          </a>
        </div>
      </div>

      <div className={styles.bottom}>
        <p className={styles.kclsu}>{siteConfig.kclsuLine}</p>
        <p className={styles.copy}>© {new Date().getFullYear()} AIΦ</p>
      </div>
    </footer>
  )
}
