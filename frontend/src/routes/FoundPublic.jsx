import { useState, useMemo, useCallback } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import FoundPersonCard from '../components/FoundPersonCard.jsx'
import MinorSafeCard from '../components/MinorSafeCard.jsx'
import LeadForm from '../components/LeadForm.jsx'
import { SelectField } from '../components/Field.jsx'
import Icon from '../components/Icon.jsx'
import { useApi } from '../api/useApi.js'
import { api } from '../api/client.js'
import { useI18n } from '../i18n/i18n.jsx'
import { AGE_BANDS, GENDERS, CENTER_NAMES } from '../lib/constants.js'
import { LANGUAGES } from '../i18n/languages.js'

// /found-public — Public mode (spacious). Public found-view: found-person-card for
// adults / minor-safe-card (NO face) for minors, filters, "I might know this person"
// → lead-form. Frames everyone as SAFE and cared-for.
export default function FoundPublic() {
  const { t } = useI18n()
  const [filters, setFilters] = useState({ center: '', age_band: '', gender: '', lang: '' })
  const [leadFor, setLeadFor] = useState(null)

  const fetchFound = useCallback(() => api.found(filters), [filters])
  const { data, loading } = useApi(fetchFound, [filters])
  const items = data?.items || []

  const set = (k) => (v) => setFilters((f) => ({ ...f, [k]: v }))

  const langOptions = useMemo(
    () => LANGUAGES.filter((l) => l.code !== 'en').map((l) => ({ value: l.label, label: l.label })),
    [],
  )

  return (
    <div className="mx-auto max-w-[1200px] px-md py-lg">
      <PageHeader title={t('found.title')} subtitle={t('found.subtitle')} />

      {/* Filters */}
      <div className="mb-lg grid gap-sm rounded-lg border border-hairline bg-surface-soft p-sm sm:grid-cols-2 lg:grid-cols-4">
        <SelectField value={filters.center} onChange={set('center')} options={CENTER_NAMES} placeholder={`${t('found.filter.center')}: ${t('found.filter.all')}`} />
        <SelectField value={filters.age_band} onChange={set('age_band')} options={AGE_BANDS} placeholder={`${t('found.filter.age')}: ${t('found.filter.all')}`} />
        <SelectField value={filters.gender} onChange={set('gender')} options={GENDERS} placeholder={`${t('found.filter.gender')}: ${t('found.filter.all')}`} />
        <SelectField value={filters.lang} onChange={set('lang')} options={langOptions} placeholder={`${t('found.filter.lang')}: ${t('found.filter.all')}`} />
      </div>

      {loading ? (
        <p className="py-xxl text-center text-muted">…</p>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-sm py-xxl text-center text-muted">
          <Icon name="search" size={40} />
          <p className="text-body-md">{t('found.none')}</p>
        </div>
      ) : (
        <div className="grid gap-md sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) =>
            // Safety: minors render as the text-only card with NO face.
            item.is_minor || item.display === 'text_only' ? (
              <MinorSafeCard key={item.case_id} item={item} onLead={setLeadFor} />
            ) : (
              <FoundPersonCard key={item.case_id} item={item} onLead={setLeadFor} />
            ),
          )}
        </div>
      )}

      <LeadForm open={!!leadFor} person={leadFor} onClose={() => setLeadFor(null)} />
    </div>
  )
}
