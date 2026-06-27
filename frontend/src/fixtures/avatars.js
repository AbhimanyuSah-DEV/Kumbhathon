// Offline-safe placeholder portraits. We never ship real faces in fixtures, and —
// per the safety rule — MINORS GET NO PHOTO at all (the data layer returns null and
// display:"text_only"). These data-URI SVGs are dignified silhouettes ("guests being
// cared for", never mugshots), and work with no network for the PWA demo.
function portrait(bg, ring) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'>
    <rect width='240' height='240' fill='${bg}'/>
    <circle cx='120' cy='96' r='44' fill='${ring}' opacity='0.9'/>
    <path d='M40 220 C40 168 80 150 120 150 C160 150 200 168 200 220 Z' fill='${ring}' opacity='0.9'/>
  </svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export const ADULT_PORTRAITS = [
  portrait('#efe9de', '#b9a98f'),
  portrait('#e8e0d2', '#a98f73'),
  portrait('#f5f0e8', '#c4b59a'),
  portrait('#e6dfd8', '#ad9c82'),
  portrait('#efe9de', '#9c8b70'),
]
