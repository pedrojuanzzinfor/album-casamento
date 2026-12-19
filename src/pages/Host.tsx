import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { GuestQr } from '../components/GuestQr'
import { HostGallery } from '../components/HostGallery'
import { siteUrl } from '../lib/appUrl'
import { errorMessage } from '../lib/errors'
import { downloadAllPhotosZip } from '../lib/exportZip'
import {
  getRequireApproval,
  listApprovedPhotos,
  listPendingPhotos,
  setRequireApproval,
  subscribeToPhotos,
  type Photo,
} from '../lib/photos'
import { qrDataUrl } from '../lib/qr'
import { isSupabaseConfigured } from '../lib/supabase'
import { useHostSession } from '../lib/useHostSession'

const HOST_PAGE_SIZE = 60

function HostLogin({ onSignIn }: { onSignIn: (email: string, password: string) => Promise<void> }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onSignIn(email, password)
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível entrar.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="page">
      <header className="page-header">
        <h1>Área dos noivos</h1>
        <p>Entre para aprovar, apagar e baixar as fotos.</p>
      </header>
      <form
        className="panel form"
        onSubmit={(event) => {
          void onSubmit(event)
        }}
      >
        <label>
          E-mail
          <input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label>
          Senha
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>
        {error ? <p className="form-msg form-msg-error">{error}</p> : null}
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </section>
  )
}

function HostPanel({ email, onSignOut }: { email: string; onSignOut: () => Promise<void> }) {
  const loadedRef = useRef(0)
  const [pending, setPending] = useState<Photo[]>([])
  const [published, setPublished] = useState<Photo[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [approvalOn, setApprovalOn] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [zipStatus, setZipStatus] = useState<string | null>(null)
  const [zipBusy, setZipBusy] = useState(false)

  const url = siteUrl()
  const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname)

  /** Recarrega mantendo a mesma quantidade de fotos publicadas já exibidas. */
  const refresh = useCallback(async () => {
    const limit = Math.max(HOST_PAGE_SIZE, loadedRef.current)
    const [nextPending, nextPublished] = await Promise.all([
      listPendingPhotos(),
      listApprovedPhotos({ limit: limit + 1 }),
    ])
    const more = nextPublished.length > limit
    const page = more ? nextPublished.slice(0, limit) : nextPublished
    loadedRef.current = page.length
    setPending(nextPending)
    setPublished(page)
    setHasMore(more)
  }, [])

  useEffect(() => {
    let cancelled = false

    void (async () => {
      try {
        await refresh()
        const approval = await getRequireApproval()
        if (!cancelled) setApprovalOn(approval)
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
      const data = await listApprovedPhotos({ limit: HOST_PAGE_SIZE + 1, offset: loadedRef.current })
      const more = data.length > HOST_PAGE_SIZE
      const page = more ? data.slice(0, HOST_PAGE_SIZE) : data
      loadedRef.current += page.length
      setPublished((current) => {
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

  async function onToggleApproval(next: boolean) {
    setError(null)
    try {
      await setRequireApproval(next)
      setApprovalOn(next)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function onDownloadQr() {
    const dataUrl = await qrDataUrl(url, 1200)
    const link = document.createElement('a')
    link.href = dataUrl
    link.download = 'qr-album-casamento.png'
    document.body.append(link)
    link.click()
    link.remove()
  }

  async function onDownloadZip() {
    setError(null)
    setZipBusy(true)
    setZipStatus('Preparando…')
    try {
      const total = await downloadAllPhotosZip((done, count) => {
        setZipStatus(`Baixando ${done} de ${count}…`)
      })
      setZipStatus(total === 0 ? 'Ainda não há fotos.' : `Pronto! ${total} fotos no arquivo.`)
    } catch (err) {
      setZipStatus(null)
      setError(errorMessage(err, 'Não foi possível gerar o arquivo.'))
    } finally {
      setZipBusy(false)
    }
  }

  return (
    <section className="page page-wide">
      <header className="page-header">
        <h1>Área dos noivos</h1>
        <p>
          Logado como {email}.{' '}
          <button
            type="button"
            className="link-button"
            onClick={() => {
              void onSignOut()
            }}
          >
            Sair
          </button>
        </p>
      </header>

      {error ? <p className="form-msg form-msg-error">{error}</p> : null}

      <div className="panel host-qr-panel">
        <h2>QR code do álbum</h2>
        <GuestQr url={url} size={220} />
        <p className="muted host-url">{url}</p>
        {isLocal ? (
          <p className="form-msg form-msg-error">
            Você está em localhost: este QR não funciona para os convidados. Abra esta página pelo
            endereço publicado no GitHub Pages para gerar o QR certo.
          </p>
        ) : null}
        <div className="host-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              void onDownloadQr()
            }}
          >
            Baixar QR (PNG para imprimir)
          </button>
          <a className="btn btn-ghost" href={siteUrl('telao')} target="_blank" rel="noreferrer">
            Abrir telão
          </a>
        </div>
      </div>

      <div className="panel">
        <h2>Publicação</h2>
        <label className="check">
          <input
            type="checkbox"
            checked={approvalOn}
            onChange={(event) => {
              void onToggleApproval(event.target.checked)
            }}
          />
          <span>
            Aprovar fotos antes de aparecerem no álbum
            <small className="muted">
              Desligado: as fotos aparecem assim que são enviadas e você pode apagar depois.
            </small>
          </span>
        </label>
      </div>

      {approvalOn || pending.length > 0 ? (
        <div className="panel">
          <h2>Aguardando aprovação ({pending.length})</h2>
          {!loading ? (
            <HostGallery
              photos={pending}
              mode="pending"
              emptyText="Nenhuma foto pendente."
              onChanged={refresh}
              onError={setError}
            />
          ) : null}
        </div>
      ) : null}

      <div className="panel">
        <div className="panel-head">
          <h2>
            Fotos publicadas ({published.length}
            {hasMore ? '+' : ''})
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={zipBusy}
            onClick={() => {
              void onDownloadZip()
            }}
          >
            Baixar todas (.zip)
          </button>
        </div>
        {zipStatus ? <p className="muted">{zipStatus}</p> : null}
        <p className="muted">
          Toque numa foto para ver em tela cheia. Marque as caixinhas para escolher várias e use a
          barra abaixo para baixar ou apagar.
        </p>
        {!loading ? (
          <HostGallery
            photos={published}
            mode="published"
            emptyText="Ainda não há fotos."
            onChanged={refresh}
            onError={setError}
          />
        ) : null}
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
  )
}

export function Host() {
  const { session, error, signIn, signOut } = useHostSession()

  if (!isSupabaseConfigured) {
    return (
      <section className="page">
        <p className="muted">Configure o Supabase para usar a área dos noivos.</p>
      </section>
    )
  }

  if (session.status === 'loading') {
    return (
      <section className="page">
        <p className="muted">Carregando…</p>
      </section>
    )
  }

  if (session.status === 'out') {
    return (
      <>
        {error ? (
          <section className="page">
            <p className="form-msg form-msg-error">{error}</p>
          </section>
        ) : null}
        <HostLogin onSignIn={signIn} />
      </>
    )
  }

  if (session.status === 'denied') {
    return (
      <section className="page">
        <header className="page-header">
          <h1>Sem acesso</h1>
          <p>
            O e-mail {session.email} entrou, mas não está autorizado como anfitrião. Rode o arquivo{' '}
            <code>supabase/add-host.sql</code> com esse e-mail no SQL Editor do Supabase.
          </p>
        </header>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            void signOut()
          }}
        >
          Sair
        </button>
      </section>
    )
  }

  return <HostPanel email={session.email} onSignOut={signOut} />
}
