import { Link } from 'react-router-dom'
import PageHeader from '../../components/PageHeader.jsx'
import { Card } from '../../components/Card.jsx'
import Button from '../../components/Button.jsx'
import Icon from '../../components/Icon.jsx'
import { useI18n } from '../../i18n/i18n.jsx'

// Admin → Board Control. The kiosk/board (/board-kiosk) is a standalone full-screen
// surface (read from 10 m). This panel launches it; it auto-rotates found persons and
// keeps minors text-only. Opens in a new tab so the command screen stays put.
export default function BoardControl() {
  const { t } = useI18n()
  return (
    <div className="px-md py-lg">
      <PageHeader title={t('admin.nav.board')} serif={false} showSource={false} />
      <Card className="flex flex-col items-start gap-md p-lg">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-lg bg-surface-dark text-on-dark">
          <Icon name="list" size={28} />
        </span>
        <p className="max-w-xl text-body-md text-body">{t('admin.board.intro')}</p>
        <div className="flex flex-wrap gap-xs">
          <a href="/board-kiosk" target="_blank" rel="noreferrer">
            <Button icon="grid">{t('admin.board.open')}</Button>
          </a>
          <Link to="/board-kiosk">
            <Button variant="secondary">{t('nav.board')}</Button>
          </Link>
        </div>
      </Card>
    </div>
  )
}
