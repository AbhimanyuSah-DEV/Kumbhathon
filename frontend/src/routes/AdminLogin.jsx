import { useState } from 'react'
import { useNavigate, useLocation, Link, Navigate } from 'react-router-dom'
import { Card } from '../components/Card.jsx'
import { Label, TextField } from '../components/Field.jsx'
import Button from '../components/Button.jsx'
import Icon from '../components/Icon.jsx'
import { Wordmark } from '../components/Logo.jsx'
import LanguageSwitcher from '../components/LanguageSwitcher.jsx'
import { useI18n } from '../i18n/i18n.jsx'
import { useAdminAuth } from '../state/adminAuth.jsx'

// Command Centre sign-in. ⚠️ CLIENT-SIDE GATE ONLY — there is no auth backend yet, so
// this does NOT authenticate anyone. It only flips a session flag so the admin UI can
// be demoed behind a sign-in screen. The notice below makes that explicit; real auth
// is backend work (see src/state/adminAuth.jsx TODO).
export default function AdminLogin() {
  const { t } = useI18n()
  const { authed, signIn } = useAdminAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [user, setUser] = useState('')
  const [pass, setPass] = useState('')

  const dest = location.state?.from || '/admin'
  // Already signed in → declarative redirect (no navigate() during render).
  if (authed) return <Navigate to={dest} replace />

  function submit(e) {
    e.preventDefault()
    signIn() // no credential check — cosmetic gate only
    navigate(dest, { replace: true })
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="flex items-center justify-between px-md py-sm">
        <Link to="/"><Wordmark /></Link>
        <LanguageSwitcher />
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-md py-xl">
        <div className="mb-lg text-center">
          <span className="mb-sm inline-flex h-14 w-14 items-center justify-center rounded-lg bg-surface-dark text-on-dark">
            <Icon name="grid" size={28} />
          </span>
          <h1 className="font-sans text-display-sm font-semibold text-ink">{t('admin.signin.title')}</h1>
          <p className="mt-xxs text-body-md text-muted">{t('admin.signin.sub')}</p>
        </div>

        <Card className="p-md">
          <form onSubmit={submit} className="grid gap-md">
            <div>
              <Label htmlFor="u">{t('admin.signin.user')}</Label>
              <TextField id="u" value={user} onChange={setUser} placeholder="OP-…" autoComplete="username" />
            </div>
            <div>
              <Label htmlFor="p">{t('admin.signin.pass')}</Label>
              <TextField id="p" type="password" value={pass} onChange={setPass} autoComplete="current-password" />
            </div>
            <Button type="submit" size="lg" full icon="check">{t('admin.signin.btn')}</Button>
          </form>

          {/* Honest demo notice — must NOT imply real security. */}
          <p className="mt-sm flex items-start gap-xxs rounded-md bg-warning/10 p-sm text-body-sm text-[#8a6a00]">
            <Icon name="bang" size={16} className="mt-[2px] shrink-0" strokeWidth={2.2} />
            {t('admin.signin.demoNote')}
          </p>
        </Card>
      </main>
    </div>
  )
}
