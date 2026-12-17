'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { siteConfig } from '@/site.config'
import styles from './SiteHeader.module.css'

const navLinks = [
  { href: '/',           label: 'Home' },
  { href: '/events',     label: 'Events' },
  { href: '/people',     label: 'People' },
  { href: '/question',   label: 'Question' },
  { href: '/fellowship', label: 'Fellowship' },
  { href: '/journal',    label: 'Journal' },
]

type MobileMenuProps = {
  programmeLinks: { href: string; label: string }[]
}

export default function MobileMenu({ programmeLinks }: MobileMenuProps) {
  const [open, setOpen] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)

  // Freeze the page, and keep wheel gestures inside the panel.
  // overflow on body alone does not stop the document scroller.
  useEffect(() => {
    if (!open) return

    const html = document.documentElement
    const body = document.body
    const scrollY = window.scrollY

    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    body.style.position = 'fixed'
    body.style.top = `-${scrollY}px`
    body.style.left = '0'
    body.style.right = '0'
    body.style.width = '100%'

    const panel = panelRef.current
    const onWheel = (event: WheelEvent) => {
      if (!panel) return
      event.preventDefault()
      const line = panel.clientHeight
      const delta = event.deltaMode === 1
        ? event.deltaY * 16
        : event.deltaMode === 2
          ? event.deltaY * line
          : event.deltaY
      panel.scrollTop += delta
    }
    panel?.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      panel?.removeEventListener('wheel', onWheel)
      html.style.overflow = ''
      body.style.overflow = ''
      body.style.position = ''
      body.style.top = ''
      body.style.left = ''
      body.style.right = ''
      body.style.width = ''
      html.style.scrollBehavior = 'auto'
      window.scrollTo(0, scrollY)
      html.style.scrollBehavior = ''
    }
  }, [open])

  return (
    <>
      <button
        className={styles.menuBtn}
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? 'Close menu' : 'Open menu'}
        onClick={() => setOpen(o => !o)}
      >
        <span className={`${styles.hamburger} ${open ? styles.open : ''}`} aria-hidden="true">
          <span /><span /><span />
        </span>
      </button>

      {open && (
        <>
        <button type="button" className={styles.scrim} aria-label="Close menu" onClick={() => setOpen(false)} />
        <div id="mobile-menu" ref={panelRef} className={styles.mobileOverlay} role="dialog" aria-modal="true" aria-label="Site navigation">
          <div className={styles.mobileInner}>
            <Image
              src="/logo-white.png"
              alt="AIΦ"
              width={80}
              height={44}
              className={styles.mobileLogo}
            />
            <nav>
              <ul className={styles.mobileNav} role="list">
                {navLinks.map(({ href, label }) => (
                  <li key={href}>
                    <Link href={href} className={styles.mobileLink} onClick={() => setOpen(false)}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
              <ul className={styles.mobileProgrammes} role="list">
                {programmeLinks.map(({ href, label }) => (
                  <li key={href}>
                    <Link href={href} className={styles.mobileProgrammeLink} onClick={() => setOpen(false)}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <a
              href={siteConfig.membershipUrl}
              className={styles.mobileJoin}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
            >
              Join
            </a>
            <p className={styles.mobileSocials}>
              <a href={siteConfig.socials.instagram} target="_blank" rel="noopener noreferrer">Instagram</a>
              {' · '}
              <a href={siteConfig.socials.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
            </p>
          </div>
        </div>
        </>
      )}
    </>
  )
}
