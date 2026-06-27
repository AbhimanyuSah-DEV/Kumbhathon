import Icon from './Icon.jsx'

// design.md §5 buttons. ALL ≥44px tall (WCAG, raised from source's 40/36).
// Coral primary is for CTAs only — never an alarm color.
const VARIANTS = {
  primary:
    'bg-primary text-on-primary hover:bg-primary-active active:bg-primary-active border border-transparent',
  secondary:
    'bg-canvas text-ink border border-hairline hover:bg-surface-soft',
  'secondary-dark':
    'bg-surface-dark-elevated text-on-dark border border-transparent hover:opacity-90',
  ghost: 'bg-transparent text-ink hover:bg-surface-soft border border-transparent',
  danger:
    'bg-error text-white border border-transparent hover:opacity-90', // rare; true error only
}

export default function Button({
  children,
  variant = 'primary',
  icon,
  iconRight,
  size = 'md',
  className = '',
  full = false,
  ...rest
}) {
  const pad = size === 'lg' ? 'px-lg py-md text-title-sm' : 'px-md py-xs text-[14px] font-medium'
  return (
    <button
      className={[
        'inline-flex items-center justify-center gap-xs rounded-md min-h-tap transition-colors',
        'disabled:opacity-50 disabled:cursor-not-allowed select-none',
        pad,
        VARIANTS[variant],
        full ? 'w-full' : '',
        className,
      ].join(' ')}
      {...rest}
    >
      {icon && <Icon name={icon} size={size === 'lg' ? 22 : 18} />}
      {children}
      {iconRight && <Icon name={iconRight} size={size === 'lg' ? 22 : 18} />}
    </button>
  )
}
