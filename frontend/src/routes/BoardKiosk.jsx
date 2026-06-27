import { useState, useEffect, useCallback, useRef } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import Logo from '../components/Logo.jsx'
import { LanguageChips } from '../components/LanguageChip.jsx'
import { useApi } from '../api/useApi.js'
import { api } from '../api/client.js'
import { useI18n } from '../i18n/i18n.jsx'

// /board-kiosk — Board/Kiosk mode (design.md §4.3): full-screen, max-contrast dark
// surface, read from 10 m by distressed/non-literate people. HUGE photo (adult) +
// board-hero SANS 700 "SAFE — Center A" + case ID (mono) + age band + language chips.
// Auto-rotating carousel; MINOR variant has NO photo. board-hero is SANS, not serif.
const ROTATE_MS = 6000

export default function BoardKiosk() {
  const { t } = useI18n()
  const { data } = useApi(useCallback(() => api.found(), []), [])
  const items = data?.items || []
  const [idx, setIdx] = useState(0)
  const timer = useRef(null)

  // Auto-rotate. Respect reduced-motion users (they get manual paging only).
  useEffect(() => {
    if (!items.length) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) return
    timer.current = setInterval(() => setIdx((i) => (i + 1) % items.length), ROTATE_MS)
    return () => clearInterval(timer.current)
  }, [items.length])

  useEffect(() => { if (idx >= items.length) setIdx(0) }, [idx, items.length])

  const person = items[idx]

  return (
    <div className="flex min-h-screen flex-col bg-surface-dark text-on-dark">
      {/* Top strip */}
      <header className="flex items-center justify-between border-b border-white/10 px-xl py-md">
        <span className="inline-flex items-center gap-sm">
          <Logo size={36} />
          <span className="font-display text-display-sm text-on-dark">Reunify</span>
        </span>
        <span className="inline-flex items-center gap-xs rounded-pill border border-accent-teal/40 bg-info/10 px-md py-xs text-title-md text-accent-teal">
          <span className="h-2.5 w-2.5 rounded-full bg-accent-teal" />
          {t('found.title')}
        </span>
        <Link to="/" className="rounded-md px-sm py-xs text-on-dark-soft hover:bg-white/5 min-h-tap inline-flex items-center">
          <Icon name="x" size={24} />
        </Link>
      </header>

      {/* Hero */}
      <div className="flex flex-1 items-center justify-center p-xl">
        {!person ? (
          <p className="text-display-sm text-on-dark-soft">…</p>
        ) : person.is_minor || person.display === 'text_only' ? (
          // MINOR — no photo, ever. Big reassuring text only.
          <div className="flex max-w-4xl flex-col items-center gap-lg text-center">
            <span className="inline-flex h-40 w-40 items-center justify-center rounded-full bg-accent-teal/15 text-accent-teal">
              <Icon name="child" size={96} />
            </span>
            <h1 className="font-sans text-[64px] font-bold leading-none tracking-tight text-on-dark sm:text-[88px]">
              {t('board.minor')}
            </h1>
            <p className="font-sans text-display-md font-semibold text-accent-teal">
              {t('board.atCenter', { center: person.found_at_center })}
            </p>
            <p className="text-title-lg text-on-dark-soft">{t('board.minor.sub')}</p>
            <p className="font-mono text-title-lg text-on-dark-soft">{t('board.caseId')} {person.case_id}</p>
          </div>
        ) : (
          <div className="grid max-w-6xl items-center gap-xl lg:grid-cols-[420px_1fr]">
            <div className="mx-auto aspect-square w-full max-w-[420px] overflow-hidden rounded-xl border-4 border-accent-teal/40 bg-surface-dark-elevated">
              <img src={person.photo_url} alt="A guest being cared for" className="h-full w-full object-cover" />
            </div>
            <div className="text-center lg:text-left">
              {/* board-hero — SANS 700, huge (design.md §2.2/§4.3) */}
              <div className="inline-flex items-center gap-sm rounded-pill bg-accent-teal/15 px-md py-xs text-accent-teal">
                <Icon name="shield" size={28} strokeWidth={2.4} />
                <span className="font-sans text-display-sm font-bold tracking-wide">{t('board.safeAt')}</span>
              </div>
              <h1 className="mt-md font-sans text-[56px] font-bold leading-[1.02] tracking-tight text-on-dark sm:text-[72px]">
                {t('board.atCenter', { center: person.found_at_center })}
              </h1>
              <div className="mt-md flex flex-wrap items-center justify-center gap-sm lg:justify-start">
                <span className="rounded-pill border border-white/15 px-md py-xs font-mono text-title-lg text-on-dark-soft">
                  {t('board.caseId')} {person.case_id}
                </span>
                <span className="rounded-pill border border-white/15 px-md py-xs text-title-lg text-on-dark-soft">
                  {person.age_band}
                </span>
              </div>
              <div className="mt-md flex justify-center lg:justify-start">
                <LanguageChips languages={person.languages} onDark max={6} />
              </div>
              <p className="mt-lg text-title-lg text-on-dark-soft">{t('board.askDesk')}</p>
            </div>
          </div>
        )}
      </div>

      {/* Pager dots + manual controls (44px taps) */}
      {items.length > 1 && (
        <footer className="flex items-center justify-center gap-md border-t border-white/10 px-xl py-md">
          <button onClick={() => setIdx((i) => (i - 1 + items.length) % items.length)} className="rounded-md p-xs text-on-dark-soft hover:bg-white/5 min-h-tap min-w-tap" aria-label="Previous">
            <Icon name="arrowLeft" size={28} />
          </button>
          <div className="flex gap-xs">
            {items.map((_, i) => (
              <span key={i} className={['h-2.5 w-2.5 rounded-full transition-colors', i === idx ? 'bg-accent-teal' : 'bg-white/20'].join(' ')} />
            ))}
          </div>
          <button onClick={() => setIdx((i) => (i + 1) % items.length)} className="rounded-md p-xs text-on-dark-soft hover:bg-white/5 min-h-tap min-w-tap" aria-label="Next">
            <Icon name="chevronRight" size={28} />
          </button>
        </footer>
      )}
    </div>
  )
}
