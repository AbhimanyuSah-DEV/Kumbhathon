import { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react'
import { STRINGS } from './strings.js'
import { LANG_BY_CODE } from './languages.js'

const I18nContext = createContext(null)
const STORAGE_KEY = 'reunify.lang'

/** Provider exposing the active language + a `t(key, vars)` translator.
 *  English is always the fallback, so untranslated keys never show as blank. */
export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved && LANG_BY_CODE[saved]) return saved
    } catch { /* ignore */ }
    return 'en'
  })

  const setLang = useCallback((code) => {
    if (!LANG_BY_CODE[code]) return
    setLangState(code)
    try { localStorage.setItem(STORAGE_KEY, code) } catch { /* ignore */ }
  }, [])

  // Reflect language on <html lang> so the [lang] CSS picks the right Noto font.
  useEffect(() => {
    document.documentElement.setAttribute('lang', lang)
  }, [lang])

  const t = useCallback(
    (key, vars) => {
      const table = STRINGS[lang] || {}
      let str = table[key] ?? STRINGS.en[key] ?? key
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          str = str.replaceAll(`{${k}}`, String(v))
        }
      }
      return str
    },
    [lang],
  )

  const value = useMemo(() => ({ lang, setLang, t, info: LANG_BY_CODE[lang] }), [lang, setLang, t])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used within I18nProvider')
  return ctx
}
