// Elevation = color-block + 1px hairline first; shadow rare (design.md §3).
export function Card({ children, className = '', dark = false, as: Tag = 'div', ...rest }) {
  return (
    <Tag
      className={[
        'rounded-lg border',
        dark
          ? 'border-white/10 bg-surface-dark-elevated text-on-dark'
          : 'border-hairline bg-surface-card',
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </Tag>
  )
}

export function Panel({ title, action, children, className = '', dark = false, icon }) {
  return (
    <section
      className={[
        'flex flex-col rounded-lg border',
        dark ? 'border-white/10 bg-surface-dark-soft text-on-dark' : 'border-hairline bg-canvas',
        className,
      ].join(' ')}
    >
      {(title || action) && (
        <header
          className={[
            'flex items-center justify-between gap-sm border-b px-md py-sm',
            dark ? 'border-white/10' : 'border-hairline',
          ].join(' ')}
        >
          <h3 className={['font-sans text-title-md', dark ? 'text-on-dark' : 'text-ink'].join(' ')}>
            {title}
          </h3>
          {action}
        </header>
      )}
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  )
}
