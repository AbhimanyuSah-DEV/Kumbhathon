import Icon from './Icon.jsx'
import Button from './Button.jsx'
import { LanguageChips } from './LanguageChip.jsx'
import { useI18n } from '../i18n/i18n.jsx'

// design.md match-candidate-card — the "Is this your mother?" panel. Found person's
// photo (large), match score, "why" chips (matching fields), and Confirm / Not a
// match. The match SUGGESTS; a human confirms (microcopy says so).
const WHY_LABEL = {
  age_band: 'Age',
  last_seen: 'Last seen nearby',
  language: 'Same language',
  name: 'Name',
  face: 'Face match',
  gender: 'Gender',
}

function scoreTone(score) {
  if (score >= 0.75) return { ring: 'border-accent-teal', text: 'text-[#2c7066]', label: 'Strong' }
  if (score >= 0.5) return { ring: 'border-accent-amber', text: 'text-[#8a6a00]', label: 'Possible' }
  return { ring: 'border-hairline', text: 'text-muted', label: 'Weak' }
}

export default function MatchCandidateCard({ candidate, relation = 'family member', onConfirm, onReject, dark = false }) {
  const { t } = useI18n()
  const tone = scoreTone(candidate.score)
  const pct = Math.round(candidate.score * 100)

  return (
    <div
      className={[
        'overflow-hidden rounded-lg border',
        dark ? 'border-white/10 bg-surface-dark-elevated text-on-dark' : 'border-hairline bg-surface-card',
      ].join(' ')}
    >
      <div className="flex flex-col gap-md p-md sm:flex-row">
        {/* Large photo (adult found person — minors never reach this public-ish flow) */}
        <div className={['relative h-40 w-40 shrink-0 overflow-hidden rounded-lg border-4', tone.ring].join(' ')}>
          {candidate.photo_url ? (
            <img src={candidate.photo_url} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-surface-cream-strong text-muted">
              <Icon name="user" size={48} />
            </div>
          )}
          <span className={['absolute bottom-1 left-1 rounded-pill bg-canvas/95 px-xs py-[2px] text-caption font-medium', tone.text].join(' ')}>
            {pct}% · {tone.label}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p className={['text-title-md', dark ? 'text-on-dark-soft' : 'text-muted'].join(' ')}>
            {t('op.match.q', { relation })}
          </p>
          <p className="mt-xxs font-mono text-body-sm text-muted">{candidate.case_id}</p>
          <p className="mt-xs text-body-md">
            <Icon name="pin" size={15} className="mr-xxs inline align-[-2px] text-accent-teal" />
            {candidate.found_at_center}
          </p>

          {candidate.languages && (
            <div className="mt-xs">
              <LanguageChips languages={candidate.languages} onDark={dark} />
            </div>
          )}

          {/* "Why" chips — the matching fields */}
          <div className="mt-sm">
            <p className={['mb-xxs text-caption-uc uppercase', dark ? 'text-on-dark-soft' : 'text-muted'].join(' ')}>
              {t('op.match.why')}
            </p>
            <div className="flex flex-wrap gap-xxs">
              {(candidate.why || []).map((w) => (
                <span
                  key={w}
                  className={[
                    'inline-flex items-center gap-xxs rounded-pill border px-xs py-[2px] text-caption',
                    dark ? 'border-white/15 text-on-dark-soft' : 'border-hairline bg-surface-soft text-body',
                  ].join(' ')}
                >
                  <Icon name="check" size={12} strokeWidth={2.4} className="text-accent-teal" />
                  {WHY_LABEL[w] || w}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className={['flex flex-col gap-xs border-t p-md sm:flex-row', dark ? 'border-white/10' : 'border-hairline'].join(' ')}>
        <Button variant="primary" icon="check" full onClick={() => onConfirm?.(candidate)}>
          {t('btn.confirm')}
        </Button>
        <Button variant={dark ? 'secondary-dark' : 'secondary'} icon="x" full onClick={() => onReject?.(candidate)}>
          {t('btn.notMatch')}
        </Button>
      </div>

      <p className={['flex items-start gap-xxs px-md pb-md text-body-sm', dark ? 'text-on-dark-soft' : 'text-muted'].join(' ')}>
        <Icon name="shield" size={15} className="mt-[2px] shrink-0 text-accent-teal" />
        {t('op.match.human')}
      </p>
    </div>
  )
}
