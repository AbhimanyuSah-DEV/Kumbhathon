import { NAME_TO_CODE } from '../i18n/languages.js'

// Shows which language(s) a person speaks (design.md language-chip). Renders the
// label in the right Noto font via lang attr so scripts shape correctly.
export default function LanguageChip({ name, onDark = false }) {
  const code = NAME_TO_CODE[(name || '').toLowerCase()]
  return (
    <span
      lang={code || undefined}
      className={[
        'inline-flex items-center rounded-pill border px-xs py-[2px] text-caption font-indic',
        onDark ? 'border-white/15 text-on-dark-soft' : 'border-hairline text-body',
      ].join(' ')}
    >
      {name}
    </span>
  )
}

export function LanguageChips({ languages = [], onDark = false, max = 4 }) {
  const shown = languages.slice(0, max)
  const extra = languages.length - shown.length
  return (
    <span className="inline-flex flex-wrap gap-xxs">
      {shown.map((l) => (
        <LanguageChip key={l} name={l} onDark={onDark} />
      ))}
      {extra > 0 && <span className="text-caption text-muted">+{extra}</span>}
    </span>
  )
}
