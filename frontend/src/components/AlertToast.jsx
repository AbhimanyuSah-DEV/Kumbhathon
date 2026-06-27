import { useEffect } from 'react'
import Icon from './Icon.jsx'

// alert-toast (community-reporting.md §5): toast on new community report / potential
// match / person verified. Calm, reassuring — teal/amber, never alarm-red.
const TONE = {
  report: { icon: 'bell', cls: 'border-accent-amber/40 bg-warning/10 text-[#8a6a00]' },
  match: { icon: 'shield', cls: 'border-accent-teal/40 bg-info/10 text-[#2c7066]' },
  verified: { icon: 'doubleCheck', cls: 'border-success/40 bg-success/10 text-[#2f7d43]' },
}

export function AlertStack({ alerts, onDismiss }) {
  return (
    <div className="pointer-events-none fixed bottom-md right-md z-[70] flex w-[min(360px,92vw)] flex-col gap-xs">
      {alerts.map((a) => (
        <Toast key={a.id} alert={a} onDismiss={onDismiss} />
      ))}
    </div>
  )
}

function Toast({ alert, onDismiss }) {
  const tone = TONE[alert.type] || TONE.report
  useEffect(() => {
    const tmr = setTimeout(() => onDismiss?.(alert.id), 6000)
    return () => clearTimeout(tmr)
  }, [alert.id, onDismiss])
  return (
    <div className={['pointer-events-auto flex items-start gap-xs rounded-lg border px-sm py-sm shadow-float bg-canvas', tone.cls].join(' ')}>
      <Icon name={tone.icon} size={20} className="mt-[1px] shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-title-sm text-ink">{alert.title}</p>
        {alert.body && <p className="text-body-sm text-muted">{alert.body}</p>}
      </div>
      <button onClick={() => onDismiss?.(alert.id)} aria-label="Dismiss" className="shrink-0 rounded p-xxs hover:bg-black/5">
        <Icon name="x" size={16} />
      </button>
    </div>
  )
}
