import Icon from './Icon.jsx'
import Button from './Button.jsx'
import StatusBadge from './StatusBadge.jsx'
import EscalationFlag from './EscalationFlag.jsx'
import { LanguageChips } from './LanguageChip.jsx'
import { useI18n } from '../i18n/i18n.jsx'

// assignment-card (community-reporting.md §13 + design.md): the volunteer's incoming
// task — person photo, location, route, language, and Accept / En route / On site /
// Verified buttons. The lifecycle advances one step at a time. MINORS show the
// guardian-verification gate and NO photo (safety).
const FLOW = ['dispatched', 'enroute', 'onsite', 'completed']
const NEXT = { dispatched: 'enroute', enroute: 'onsite', onsite: 'completed' }

// Map the volunteer's action button to the lifecycle transition.
const ACTION_LABEL = {
  dispatched: 'vol.accept',
  enroute: 'vol.enroute',
  onsite: 'vol.onsite',
}

export default function AssignmentCard({ assignment, onAdvance, onVerify, dark = true }) {
  const { t } = useI18n()
  const p = assignment.person || {}
  const status = assignment.status
  const isMinor = p.is_minor
  const done = status === 'completed'

  return (
    <article
      className={[
        'overflow-hidden rounded-lg border',
        dark ? 'border-white/10 bg-surface-dark-elevated text-on-dark' : 'border-hairline bg-surface-card',
      ].join(' ')}
    >
      <div className="flex gap-md p-md">
        {/* Photo (adult) or child icon (minor — never a face) */}
        <div className="h-28 w-28 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-surface-dark-soft">
          {isMinor || !p.photo_url ? (
            <div className="flex h-full w-full items-center justify-center text-accent-teal">
              <Icon name={isMinor ? 'child' : 'user'} size={44} />
            </div>
          ) : (
            <img src={p.photo_url} alt="" className="h-full w-full object-cover" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-xs">
            <span className="font-mono text-body-sm text-on-dark-soft">{assignment.case_id}</span>
            <StatusBadge status={status === 'completed' ? 'verified' : 'volunteer_dispatched'} size="sm" />
            {isMinor && <EscalationFlag label="Child" />}
          </div>

          <p className="mt-xxs text-title-sm text-on-dark">{p.age_band} · {p.gender}</p>
          {p.clothing && <p className="text-body-sm text-on-dark-soft">{p.clothing}</p>}

          <div className="mt-xs grid gap-xxs text-body-sm text-on-dark-soft">
            <span className="flex items-center gap-xxs"><Icon name="pin" size={14} className="text-accent-teal" /> {t('vol.location')}: {p.nearest_center}</span>
            <span className="flex items-center gap-xxs"><Icon name="navigation" size={14} className="text-accent-amber" /> {t('vol.route')}: {p.navigation_hint}{assignment.eta_minutes ? ` · ${t('vol.eta')} ${assignment.eta_minutes} ${t('vol.minutes')}` : ''}</span>
          </div>

          <div className="mt-xs"><LanguageChips languages={p.languages} onDark max={4} /></div>
        </div>
      </div>

      {/* Lifecycle dots */}
      <div className="flex items-center gap-xxs px-md">
        {FLOW.map((s, i) => {
          const reached = FLOW.indexOf(status) >= i
          return <span key={s} className={['h-1.5 flex-1 rounded-full', reached ? 'bg-accent-teal' : 'bg-white/15'].join(' ')} />
        })}
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-xs p-md">
        {isMinor && status === 'onsite' && (
          <p className="flex items-start gap-xxs rounded-md bg-error/10 p-sm text-body-sm text-error">
            <Icon name="bang" size={16} className="mt-[2px] shrink-0" strokeWidth={2.2} />
            {t('vol.guardianGate')}
          </p>
        )}

        {done ? (
          <div className="flex items-center gap-xs text-success">
            <Icon name="doubleCheck" size={20} /> <span className="text-title-sm">{t('vol.verified')}</span>
          </div>
        ) : status === 'onsite' ? (
          <Button variant="primary" icon="check" full onClick={() => onVerify?.(assignment)}>
            {t('vol.verified')}
          </Button>
        ) : (
          <Button variant="primary" icon={status === 'dispatched' ? 'check' : 'route'} full onClick={() => onAdvance?.(assignment, NEXT[status])}>
            {t(ACTION_LABEL[status])}
          </Button>
        )}
      </div>
    </article>
  )
}
