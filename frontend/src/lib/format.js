// Small formatting helpers.
export function timeAgo(t, dict) {
  if (!t) return ''
  const then = new Date(t.replace(' ', 'T'))
  const mins = Math.round((Date.now() - then.getTime()) / 60000)
  if (Number.isNaN(mins)) return t
  if (mins < 1) return dict('common.justNow')
  if (mins < 60) return dict('common.minutesAgo', { n: mins })
  const h = Math.round(mins / 60)
  if (h < 48) return dict('common.hoursAgo', { n: h })
  // For the synthetic 2027 dates, just show the date.
  return t.slice(0, 16)
}

export function shortTime(t) {
  if (!t) return ''
  return t.slice(5, 16) // MM-DD HH:MM
}
