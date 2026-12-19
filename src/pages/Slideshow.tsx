import { useCallback, useEffect, useRef, useState } from 'react'
import { GuestQr } from '../components/GuestQr'
import { siteUrl } from '../lib/appUrl'
import { COUPLE_NAMES } from '../lib/config'
import { listApprovedPhotos, subscribeToPhotos, type Photo } from '../lib/photos'
import { isSupabaseConfigured } from '../lib/supabase'

const SLIDE_MS = 7000
const MAX_SLIDES = 200

/** Telão: passa as fotos publicadas em tela cheia; fotos novas entram na hora. */
export function Slideshow() {
  const [photos, setPhotos] = useState<Photo[]>([])
  const [index, setIndex] = useState(0)
  const newestRef = useRef<string | null>(null)

  const refresh = useCallback(async () => {
    const data = await listApprovedPhotos({ limit: MAX_SLIDES, offset: 0 })
    const newest = data[0]?.id ?? null
    // Chegou foto nova: mostra primeiro.
    if (newestRef.current !== null && newest !== null && newest !== newestRef.current) {
      setIndex(0)
    }
    newestRef.current = newest
    setPhotos(data)
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) return
    void refresh().catch(() => undefined)
    const unsubscribe = subscribeToPhotos(() => {
      void refresh().catch(() => undefined)
    })
    return unsubscribe
  }, [refresh])

  useEffect(() => {
    if (photos.length < 2) return
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % photos.length)
    }, SLIDE_MS)
    return () => window.clearInterval(timer)
  }, [photos.length])

  // Pré-carrega a próxima para a troca não piscar.
  useEffect(() => {
    if (photos.length < 2) return
    const next = photos[(index + 1) % photos.length]
    if (next) new Image().src = next.publicUrl
  }, [photos, index])

  const current = photos.length > 0 ? photos[index % photos.length] : undefined

  return (
    <div className="slideshow">
      {current ? (
        <figure key={current.id} className="slide">
          <img src={current.publicUrl} alt="" />
          {current.submitted_by ? <figcaption>{current.submitted_by}</figcaption> : null}
        </figure>
      ) : (
        <div className="slide-empty">
          <h1>{COUPLE_NAMES}</h1>
          <p>As fotos aparecem aqui assim que forem enviadas.</p>
        </div>
      )}

      <aside className="slide-qr">
        <GuestQr url={siteUrl()} size={110} />
        <span>Envie suas fotos</span>
      </aside>
    </div>
  )
}
