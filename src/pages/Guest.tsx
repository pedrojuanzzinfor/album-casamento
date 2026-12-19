import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Lightbox } from '../components/Lightbox'
import { PhotoImg } from '../components/PhotoImg'
import { COUPLE_NAMES, MAX_FILES_PER_UPLOAD, PAGE_SIZE, WEDDING_DATE } from '../lib/config'
import { errorMessage } from '../lib/errors'
import { getRememberedGuestName, rememberGuestName } from '../lib/guestName'
import { filesFromPhotoPicker, guestPhotoFileInputAttrs } from '../lib/photoPicker'
import {
  getRequireApproval,
  listApprovedPhotos,
  subscribeToPhotos,
  uploadPhoto,
  type Photo,
} from '../lib/photos'
import { isSupabaseConfigured } from '../lib/supabase'

export function Guest() {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const loadedRef = useRef(0)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [loadingMore, setLoadingMore] = useState(false)
  const [name, setName] = useState(() => getRememberedGuestName())
  const [submitting, setSubmitting] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [requireApproval, setRequireApproval] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  /** Recarrega do começo mantendo a mesma quantidade de fotos já exibidas. */
  const refresh = useCallback(async () => {
    const limit = Math.max(PAGE_SIZE, loadedRef.current)
    const data = await listApprovedPhotos({ limit: limit + 1, offset: 0 })
    const more = data.length > limit
    const page = more ? data.slice(0, limit) : data
    loadedRef.current = page.length
    setPhotos(page)
    setHasMore(more)
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) return

    let cancelled = false

    void (async () => {
      try {
        await refresh()
        const approval = await getRequireApproval().catch(() => false)
        if (!cancelled) setRequireApproval(approval)
      } catch (err) {
        if (!cancelled) setError(errorMessage(err, 'Não foi possível carregar as fotos.'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    const unsubscribe = subscribeToPhotos(() => {
      void refresh().catch(() => undefined)
    })

    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [refresh])

  async function loadMore() {
    setLoadingMore(true)
    try {
      const data = await listApprovedPhotos({ limit: PAGE_SIZE + 1, offset: loadedRef.current })
      const more = data.length > PAGE_SIZE
      const page = more ? data.slice(0, PAGE_SIZE) : data
      loadedRef.current += page.length
      setPhotos((current) => {
        const known = new Set(current.map((photo) => photo.id))
        return [...current, ...page.filter((photo) => !known.has(photo.id))]
      })
      setHasMore(more)
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível carregar mais fotos.'))
    } finally {
      setLoadingMore(false)
    }
  }

  async function uploadSelected(files: File[], skipped = 0) {
    setSubmitting(true)
    setError(null)
    setSuccess(null)

    let ok = 0
    const failures: string[] = []

    try {
      for (const [index, file] of files.entries()) {
        setProgress(files.length > 1 ? `Enviando ${index + 1} de ${files.length}…` : 'Enviando…')
        try {
          await uploadPhoto({ file, submittedBy: name })
          ok += 1
        } catch (err) {
          failures.push(`${file.name || 'foto'}: ${errorMessage(err, 'não foi possível enviar.')}`)
        }
      }

      if (inputRef.current) inputRef.current.value = ''

      if (ok > 0) {
        rememberGuestName(name)
        const sent = ok === 1 ? 'Foto enviada' : `${ok} fotos enviadas`
        const base = requireApproval
          ? `${sent}! Elas aparecem no álbum depois que os noivos aprovarem.`
          : `${sent}! Obrigado por compartilhar ♥`
        setSuccess(
          skipped > 0
            ? `${base} Você escolheu ${files.length + skipped} fotos, mas o limite é ${MAX_FILES_PER_UPLOAD} por vez: escolha as ${skipped} restantes de novo para enviá-las.`
            : base,
        )
        await refresh().catch(() => undefined)
      }

      if (failures.length > 0) {
        setError(
          ok === 0
            ? failures[0] ?? 'Não foi possível enviar.'
            : `${ok} enviada(s), ${failures.length} com erro. Tente enviar as que faltam de novo.`,
        )
      }
    } finally {
      setProgress(null)
      setSubmitting(false)
    }
  }

  function onPick(event: ChangeEvent<HTMLInputElement>) {
    const next = filesFromPhotoPicker(event.target.files)
    if (next.length === 0) {
      setError('Escolha arquivos de imagem (JPG, PNG, HEIC…).')
      return
    }
    // Limite por envio: manda as primeiras e avisa quantas ficaram de fora.
    const batch = next.slice(0, MAX_FILES_PER_UPLOAD)
    void uploadSelected(batch, next.length - batch.length)
  }

  return (
    <>
      <section className="hero">
        <p className="hero-kicker">Álbum de fotos</p>
        <h1 className="hero-title">{COUPLE_NAMES}</h1>
        {WEDDING_DATE ? <p className="hero-date">{WEDDING_DATE}</p> : null}
        <p className="hero-lead">
          Tirou uma foto que merece ficar? Envie aqui e ela entra no nosso álbum.
        </p>
      </section>

      <section className="page">
        <div className="panel form">
          <input
            ref={inputRef}
            className="visually-hidden"
            aria-label="Escolher fotos"
            {...guestPhotoFileInputAttrs({ multiple: true })}
            onChange={onPick}
            disabled={submitting || !isSupabaseConfigured}
          />

          <button
            className="btn btn-primary btn-lg"
            type="button"
            disabled={submitting || !isSupabaseConfigured}
            onClick={() => inputRef.current?.click()}
          >
            {submitting ? (progress ?? 'Enviando…') : 'Enviar fotos'}
          </button>

          <p className="muted upload-hint">Você pode enviar até {MAX_FILES_PER_UPLOAD} fotos por vez.</p>

          <label>
            Seu nome (opcional)
            <input
              name="name"
              autoComplete="name"
              autoCapitalize="words"
              maxLength={60}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Como você quer aparecer?"
            />
          </label>

          {error ? <p className="form-msg form-msg-error">{error}</p> : null}
          {success ? <p className="form-msg form-msg-ok">{success}</p> : null}
        </div>

        <div className="panel">
          <h2>Fotos do álbum</h2>
          {loading ? <p className="muted">Carregando…</p> : null}
          {!loading && photos.length === 0 ? (
            <p className="muted">Ainda não há fotos. Seja o primeiro a enviar!</p>
          ) : null}

          <ul className="photo-grid">
            {photos.map((photo, index) => (
              <li key={photo.id}>
                <button
                  type="button"
                  className="photo-tile"
                  aria-label={
                    photo.submitted_by ? `Abrir foto de ${photo.submitted_by}` : 'Abrir foto'
                  }
                  onClick={() => setLightboxIndex(index)}
                >
                  <PhotoImg photo={photo} loading="lazy" />
                  {photo.submitted_by ? (
                    <span className="photo-tile-name">{photo.submitted_by}</span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>

          {hasMore ? (
            <button
              type="button"
              className="btn btn-ghost load-more"
              disabled={loadingMore}
              onClick={() => {
                void loadMore()
              }}
            >
              {loadingMore ? 'Carregando…' : 'Ver mais fotos'}
            </button>
          ) : null}
        </div>
      </section>

      {lightboxIndex !== null ? (
        <Lightbox
          photos={photos}
          index={Math.min(lightboxIndex, photos.length - 1)}
          onClose={() => setLightboxIndex(null)}
          onIndexChange={setLightboxIndex}
        />
      ) : null}
    </>
  )
}
