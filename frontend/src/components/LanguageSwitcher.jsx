import { useState, useRef, useEffect } from 'react'
import Icon from './Icon.jsx'
import { useI18n } from '../i18n/i18n.jsx'
import { LANGUAGES } from '../i18n/languages.js'

// Language switcher for the 10 Indic-script languages + English (design.md §6).
// Native names render in their own Noto font (lang attr → [lang] CSS rule). 44px taps.
export default function LanguageSwitcher({ onDark = false }) {
  const { lang, setLang, info } = useI18n()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={[
          'inline-flex items-center gap-xs rounded-md border px-sm min-h-tap text-[14px] font-medium',
          onDark ? 'border-white/15 text-on-dark bg-white/5' : 'border-hairline text-ink bg-canvas hover:bg-surface-soft',
        ].join(' ')}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Select language"
      >
        <Icon name="language" size={18} />
        <span lang={info.code} className={info.script !== 'Latin' ? 'font-indic' : ''}>{info.native}</span>
        <Icon name="chevronDown" size={16} />
      </button>

      {open && (
        <ul
          className="absolute right-0 z-50 mt-xxs max-h-80 w-56 overflow-auto rounded-lg border border-hairline bg-canvas py-xxs shadow-float scroll-soft"
          role="listbox"
        >
          {LANGUAGES.map((l) => (
            <li key={l.code} role="option" aria-selected={l.code === lang}>
              <button
                onClick={() => { setLang(l.code); setOpen(false) }}
                className={[
                  'flex w-full items-center justify-between gap-sm px-md min-h-tap text-left text-[15px] hover:bg-surface-soft',
                  l.code === lang ? 'bg-surface-soft' : '',
                ].join(' ')}
              >
                <span lang={l.code} className={l.script !== 'Latin' ? 'font-indic' : ''}>{l.native}</span>
                <span className="text-caption text-muted">{l.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
