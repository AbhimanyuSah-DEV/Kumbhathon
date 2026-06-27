import { useRef, useState, useEffect } from 'react'
import Icon from './Icon.jsx'
import Button from './Button.jsx'
import { useI18n } from '../i18n/i18n.jsx'

// design.md photo-capture-control: capture → preview → confirm, with the
// "stored securely, used only to reunite" microcopy. Produces a File; the raw image
// would stay encrypted/local on the device (template, not image, crosses sync).
// Uses getUserMedia when available; gracefully falls back to a file picker (which on
// mobile opens the camera via capture="environment"). For a MINOR, extra microcopy
// reminds the operator the photo is never shown publicly.
export default function PhotoCaptureControl({ onCapture, isMinor = false, className = '' }) {
  const { t } = useI18n()
  const videoRef = useRef(null)
  const fileRef = useRef(null)
  const streamRef = useRef(null)
  const [preview, setPreview] = useState(null)
  const [streaming, setStreaming] = useState(false)
  const [err, setErr] = useState(false)

  useEffect(() => () => stopStream(), [])

  function stopStream() {
    streamRef.current?.getTracks?.().forEach((tr) => tr.stop())
    streamRef.current = null
    setStreaming(false)
  }

  async function startCamera() {
    setErr(false)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setStreaming(true)
    } catch {
      // No camera / denied → fall back to the file picker path.
      setErr(true)
      fileRef.current?.click()
    }
  }

  function snap() {
    const video = videoRef.current
    if (!video) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth || 480
    canvas.height = video.videoHeight || 480
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob((blob) => {
      const file = new File([blob], 'capture.jpg', { type: 'image/jpeg' })
      setPreview(URL.createObjectURL(blob))
      onCapture?.(file)
      stopStream()
    }, 'image/jpeg', 0.85)
  }

  function onFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setPreview(URL.createObjectURL(file))
    onCapture?.(file)
  }

  function reset() {
    setPreview(null)
    onCapture?.(null)
  }

  return (
    <div className={className}>
      <div className="overflow-hidden rounded-lg border border-hairline bg-surface-soft">
        <div className="relative flex aspect-[4/3] items-center justify-center bg-surface-cream-strong">
          {preview ? (
            <img src={preview} alt="Captured preview" className="h-full w-full object-cover" />
          ) : streaming ? (
            <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
          ) : (
            <div className="flex flex-col items-center gap-xs text-muted">
              <Icon name="camera" size={40} />
              <span className="text-body-sm">{t('btn.capture')}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-xs border-t border-hairline p-sm">
          {!preview && !streaming && (
            <Button variant="secondary" icon="camera" onClick={startCamera}>
              {t('btn.capture')}
            </Button>
          )}
          {streaming && (
            <Button variant="primary" icon="camera" onClick={snap}>
              {t('btn.usePhoto')}
            </Button>
          )}
          {preview && (
            <Button variant="secondary" icon="refresh" onClick={reset}>
              {t('btn.retake')}
            </Button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={onFile}
            className="hidden"
          />
          {!streaming && (
            <Button variant="ghost" onClick={() => fileRef.current?.click()}>
              {err ? t('btn.capture') : 'Choose file'}
            </Button>
          )}
        </div>
      </div>

      {/* Privacy microcopy — always reassure; minors get the extra notice. */}
      <p className="mt-xs flex items-start gap-xxs text-body-sm text-muted">
        <Icon name="shield" size={15} className="mt-[2px] shrink-0 text-accent-teal" />
        <span>
          {t('photo.secure')}
          {isMinor && <span className="mt-xxs block text-body-strong">{t('photo.minor')}</span>}
        </span>
      </p>
    </div>
  )
}
