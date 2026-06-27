import Icon from './Icon.jsx'

// Horizontal step indicator for multi-step community flows. Step labels are short;
// current step is coral, done steps show a check (icon + state, not color alone).
export default function Stepper({ steps, current }) {
  return (
    <ol className="mb-lg flex items-center gap-xxs">
      {steps.map((label, i) => {
        const done = i < current
        const active = i === current
        return (
          <li key={label} className="flex flex-1 items-center gap-xxs">
            <span
              className={[
                'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-caption font-medium',
                done ? 'border-accent-teal bg-accent-teal/15 text-[#2c7066]'
                  : active ? 'border-primary bg-primary text-on-primary'
                  : 'border-hairline bg-canvas text-muted',
              ].join(' ')}
            >
              {done ? <Icon name="check" size={15} strokeWidth={2.4} /> : i + 1}
            </span>
            <span className={['truncate text-body-sm', active ? 'font-medium text-ink' : 'text-muted'].join(' ')}>
              {label}
            </span>
            {i < steps.length - 1 && <span className="mx-xxs h-px flex-1 bg-hairline" />}
          </li>
        )
      })}
    </ol>
  )
}
