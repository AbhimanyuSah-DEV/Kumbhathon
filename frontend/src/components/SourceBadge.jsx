import { useEffect, useState } from 'react'
import { subscribeSource, apiBaseUrl } from '../api/client.js'
import { useI18n } from '../i18n/i18n.jsx'

// Shows whether data is coming from the LIVE backend or the built-in SAMPLE layer.
// "Sample data" is neutral grey — not an error — consistent with the offline tone.
export default function SourceBadge() {
  const { t } = useI18n()
  const [source, setSource] = useState('unknown')
  useEffect(() => subscribeSource(setSource), [])
  if (source === 'unknown') return null
  const live = source === 'live'
  return (
    <span
      className={[
        'inline-flex items-center gap-xxs rounded-pill border px-xs py-[2px] text-caption',
        live ? 'border-accent-teal/40 text-[#2c7066] bg-info/10' : 'border-hairline text-muted bg-surface-soft',
      ].join(' ')}
      title={live ? apiBaseUrl : 'Backend unreachable — using built-in sample data'}
    >
      <span className={['h-1.5 w-1.5 rounded-full', live ? 'bg-accent-teal' : 'bg-neutral'].join(' ')} />
      {live ? t('data.live') : t('data.mock')}
    </span>
  )
}
