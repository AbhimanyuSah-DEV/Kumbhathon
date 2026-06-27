import Icon from './Icon.jsx'
import { useI18n } from '../i18n/i18n.jsx'

// design.md escalation-flag — small red "!" chip on vulnerable cases (no name + very
// young/old + no phone + non-local language). Red is RARE and deliberate here.
export default function EscalationFlag({ label, className = '' }) {
  const { t } = useI18n()
  return (
    <span
      className={[
        'inline-flex items-center gap-xxs rounded-pill border border-error/40 bg-error/10 px-xs py-[2px] text-caption font-medium text-error',
        className,
      ].join(' ')}
    >
      <Icon name="bang" size={13} strokeWidth={2.2} />
      {label || t('status.priority')}
    </span>
  )
}

// Rule from design.md/community §7: minors & medical > elderly > others.
export function vulnerabilityScore(rec) {
  let s = 0
  if (rec.is_minor) s += 3
  if (rec.age_band === '80+' || rec.age_band === '71-80') s += 2
  if (!rec.name) s += 1
  if (!rec.reporter_mobile && !rec.reporter_contact) s += 1
  return s
}
