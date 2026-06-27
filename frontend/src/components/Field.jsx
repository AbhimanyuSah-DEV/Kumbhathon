// Form primitives — design.md text-input: cream, hairline, md radius, 44px tall,
// coral focus ring (handled globally). Operator mode: large fields, optional-field
// tolerance — blank name/phone are EXPECTED, so no red errors for empty optionals.
export function Label({ children, htmlFor, hint, optional }) {
  return (
    <label htmlFor={htmlFor} className="mb-xxs block text-title-sm text-body-strong">
      {children}
      {optional && <span className="ml-xs text-caption font-normal text-muted">(optional)</span>}
      {hint && <span className="mt-[2px] block text-body-sm font-normal text-muted">{hint}</span>}
    </label>
  )
}

const baseInput =
  'w-full rounded-md border border-hairline bg-canvas px-md py-sm text-body-md text-ink ' +
  'placeholder:text-muted-soft min-h-tap focus:border-primary'

export function TextField({ id, value, onChange, placeholder, type = 'text', inputMode, indic, ...rest }) {
  return (
    <input
      id={id}
      type={type}
      inputMode={inputMode}
      value={value ?? ''}
      onChange={(e) => onChange?.(e.target.value)}
      placeholder={placeholder}
      className={[baseInput, indic ? 'font-indic' : ''].join(' ')}
      {...rest}
    />
  )
}

export function TextArea({ id, value, onChange, placeholder, rows = 3, indic, ...rest }) {
  return (
    <textarea
      id={id}
      rows={rows}
      value={value ?? ''}
      onChange={(e) => onChange?.(e.target.value)}
      placeholder={placeholder}
      className={[baseInput, 'py-sm leading-relaxed', indic ? 'font-indic' : ''].join(' ')}
      {...rest}
    />
  )
}

export function SelectField({ id, value, onChange, options, placeholder, ...rest }) {
  return (
    <select
      id={id}
      value={value ?? ''}
      onChange={(e) => onChange?.(e.target.value)}
      className={[baseInput, 'appearance-none bg-canvas pr-xl'].join(' ')}
      {...rest}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((o) =>
        typeof o === 'string' ? (
          <option key={o} value={o}>{o}</option>
        ) : (
          <option key={o.value} value={o.value}>{o.label}</option>
        ),
      )}
    </select>
  )
}

// Big, glove-friendly segmented choice (e.g. report type, gender, role).
// NOTE: static class strings so Tailwind's content scanner keeps them (no dynamic
// `grid-cols-${n}` — that would be purged from the build).
export function SegmentedField({ value, onChange, options, columns = 2 }) {
  return (
    <div className={['grid gap-xs', columns === 3 ? 'grid-cols-3' : 'grid-cols-2'].join(' ')}>
      {options.map((o) => {
        const opt = typeof o === 'string' ? { value: o, label: o } : o
        const active = value === opt.value
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange?.(opt.value)}
            aria-pressed={active}
            className={[
              'flex items-center justify-center rounded-md border px-sm min-h-tap text-title-sm transition-colors',
              active
                ? 'border-primary bg-primary/10 text-primary-active font-medium'
                : 'border-hairline bg-canvas text-body hover:bg-surface-soft',
            ].join(' ')}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}
