import { useEffect, useRef, type ReactNode } from 'react'
import type { Photo } from '../lib/photos'

type Props = {
  photos: Photo[]
  index: number
  onClose: () => void
  onIndexChange: (next: number) => void
  /** Botões extras para a foto atual (ex.: baixar, apagar na área dos noivos). */
  renderActions?: (photo: Photo) => ReactNode
}

export function Lightbox({ photos, index, onClose, onIndexChange, renderActions }: Props) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const photo = photos[index]
  const hasPrev = index > 0
  const hasNext = index < photos.length - 1
  const canFullscreen = typeof document !== 'undefined' && document.fullscreenEnabled

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowLeft' && index > 0) onIndexChange(index - 1)
      if (event.key === 'ArrowRight' && index < photos.length - 1) onIndexChange(index + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, photos.length, onClose, onIndexChange])

  // Se o navegador ficou em tela cheia, sai ao fechar a foto.
  useEffect(() => {
    return () => {
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => undefined)
      }
    }
  }, [])

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined)
    } else {
      void rootRef.current?.requestFullscreen().catch(() => undefined)
    }
  }

  if (!photo) return null

  return (
    <div
      ref={rootRef}
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Foto ampliada"
      onClick={onClose}
    >
      <button type="button" className="lightbox-close" aria-label="Fechar" onClick={onClose}>
        ×
      </button>
      {canFullscreen ? (
        <button
          type="button"
          className="lightbox-fs"
          aria-label="Alternar tela cheia"
          onClick={(event) => {
            event.stopPropagation()
            toggleFullscreen()
          }}
        >
          ⛶
        </button>
      ) : null}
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
      {renderActions ? (
        <div className="lightbox-actions" onClick={(event) => event.stopPropagation()}>
          {renderActions(photo)}
        </div>
      ) : null}
    </div>
  )
}
