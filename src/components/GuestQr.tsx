import { useEffect, useState } from 'react'
import { qrDataUrl } from '../lib/qr'

type Props = {
  url: string
  /** Lado do QR em px. */
  size?: number
  className?: string
}

export function GuestQr({ url, size = 220, className = '' }: Props) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    qrDataUrl(url, size * 2)
      .then((dataUrl) => {
        if (!cancelled) setSrc(dataUrl)
      })
      .catch(() => {
        if (!cancelled) setSrc(null)
      })
    return () => {
      cancelled = true
    }
  }, [url, size])

  return (
    <div className={`guest-qr ${className}`.trim()}>
      {src ? (
        <img src={src} width={size} height={size} alt="QR code para enviar fotos ao álbum" />
      ) : (
        <div className="guest-qr-placeholder" style={{ width: size, height: size }} />
      )}
    </div>
  )
}
