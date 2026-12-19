import { useEffect } from 'react'
import type { Photo } from '../lib/photos'

type Props = {
  photos: Photo[]
  index: number
  onClose: () => void
  onIndexChange: (next: number) => void
}

export function Lightbox({ photos, index, onClose, onIndexChange }: Props) {
  const photo = photos[index]
  const hasPrev = index > 0
  const hasNext = index < photos.length - 1

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowLeft' && index > 0) onIndexChange(index - 1)
      if (event.key === 'ArrowRight' && index < photos.length - 1) onIndexChange(index + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, photos.length, onClose, onIndexChange])

  if (!photo) return null

  return (
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Foto ampliada"
      onClick={onClose}
    >
      <button type="button" className="lightbox-close" aria-label="Fechar" onClick={onClose}>
        ×
      </button>
      {hasPrev ? (
        <button
          type="button"
          className="lightbox-nav lightbox-prev"
          aria-label="Foto anterior"
          onClick={(event) => {
            event.stopPropagation()
            onIndexChange(index - 1)
          }}
        >
          ‹
        </button>
      ) : null}
      <figure onClick={(event) => event.stopPropagation()}>
        <img
          src={photo.publicUrl}
          alt={photo.submitted_by ? `Foto enviada por ${photo.submitted_by}` : 'Foto do casamento'}
        />
        {photo.submitted_by ? <figcaption>{photo.submitted_by}</figcaption> : null}
      </figure>
      {hasNext ? (
        <button
          type="button"
          className="lightbox-nav lightbox-next"
          aria-label="Próxima foto"
          onClick={(event) => {
            event.stopPropagation()
            onIndexChange(index + 1)
          }}
        >
          ›
        </button>
      ) : null}
    </div>
  )
}
