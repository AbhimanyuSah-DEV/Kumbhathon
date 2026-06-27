// The 10 Indic-script languages of the dataset + English (design.md §6).
// All are LEFT-TO-RIGHT — no RTL needed. `noto` documents the Noto subset each needs.
export const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English', script: 'Latin', noto: null },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', script: 'Devanagari', noto: 'Noto Sans Devanagari' },
  { code: 'mr', label: 'Marathi', native: 'मराठी', script: 'Devanagari', noto: 'Noto Sans Devanagari' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা', script: 'Bengali', noto: 'Noto Sans Bengali' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்', script: 'Tamil', noto: 'Noto Sans Tamil' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు', script: 'Telugu', noto: 'Noto Sans Telugu' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ', script: 'Kannada', noto: 'Noto Sans Kannada' },
  { code: 'gu', label: 'Gujarati', native: 'ગુજરાતી', script: 'Gujarati', noto: 'Noto Sans Gujarati' },
  { code: 'mai', label: 'Maithili', native: 'मैथिली', script: 'Devanagari', noto: 'Noto Sans Devanagari' },
  { code: 'bho', label: 'Bhojpuri', native: 'भोजपुरी', script: 'Devanagari', noto: 'Noto Sans Devanagari' },
  { code: 'awa', label: 'Awadhi', native: 'अवधी', script: 'Devanagari', noto: 'Noto Sans Devanagari' },
]

export const LANG_BY_CODE = Object.fromEntries(LANGUAGES.map((l) => [l.code, l]))

// Map a dataset language NAME (e.g. "Tamil") to its code, for language chips.
export const NAME_TO_CODE = Object.fromEntries(
  LANGUAGES.map((l) => [l.label.toLowerCase(), l.code]),
)
