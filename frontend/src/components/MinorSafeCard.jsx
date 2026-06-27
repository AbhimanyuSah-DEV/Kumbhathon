import Icon from './Icon.jsx'
import Button from './Button.jsx'
import { useI18n } from '../i18n/i18n.jsx'

// minor-safe-card (design.md §5): NO PHOTO, NO FACE. Distinct soft styling (child
// icon). "A child is safe at Center X — please ask at the help desk." + age band +
// case ID. Honors display:"text_only". Release ONLY via guardian verification.
// This is a hard safety rule: a minor is NEVER shown as a photo publicly.
export default function MinorSafeCard({ item, onLead, dark = false }) {
  const { t } = useI18n()
  return (
    <article
      className={[
        'flex flex-col gap-sm rounded-lg border-2 border-dashed p-md',
        dark
          ? 'border-accent-teal/40 bg-surface-dark-elevated text-on-dark'
          : 'border-accent-teal/40 bg-info/5',
      ].join(' ')}
    >
      <div className="flex items-center gap-sm">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-accent-teal/15 text-[#2c7066]">
          <Icon name="child" size={26} />
        </span>
        <div>
          <h3 className={['text-title-md', dark ? 'text-on-dark' : 'text-ink'].join(' ')}>
            {t('found.minor.title')}
          </h3>
          <span className={['font-mono text-body-sm', dark ? 'text-on-dark-soft' : 'text-muted'].join(' ')}>
            {item.case_id} · {item.age_band}
          </span>
        </div>
      </div>

      <p className={['text-body-md', dark ? 'text-on-dark-soft' : 'text-body'].join(' ')}>
        {t('found.minor.body', { center: item.found_at_center })}
      </p>

      <div className="mt-auto pt-xxs">
        <Button variant={dark ? 'secondary-dark' : 'secondary'} full icon="phone" onClick={() => onLead?.(item)}>
          {t('btn.knowThisPerson')}
        </Button>
      </div>

      <p className={['flex items-start gap-xxs text-body-sm', dark ? 'text-on-dark-soft' : 'text-muted'].join(' ')}>
        <Icon name="shield" size={15} className="mt-[2px] shrink-0 text-accent-teal" />
        {t('minor.flag')}
      </p>
    </article>
  )
}
