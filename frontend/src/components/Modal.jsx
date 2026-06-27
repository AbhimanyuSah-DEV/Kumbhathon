import { useEffect } from 'react'
import Icon from './Icon.jsx'

// Accessible modal: focus trap-lite (Esc to close), backdrop click, scroll lock.
export default function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-md" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0" onClick={onClose} />
      <div className={['relative max-h-[92vh] w-full overflow-auto rounded-t-xl bg-canvas shadow-float sm:rounded-xl scroll-soft', maxWidth].join(' ')}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-hairline bg-canvas px-md py-sm">
          <h2 className="text-title-lg text-ink">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="inline-flex min-h-tap min-w-tap items-center justify-center rounded-md hover:bg-surface-soft">
            <Icon name="x" size={22} />
          </button>
        </div>
        <div className="p-md">{children}</div>
      </div>
    </div>
  )
}
