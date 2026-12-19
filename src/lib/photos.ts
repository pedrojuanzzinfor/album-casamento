import { PAGE_SIZE, PHOTO_BUCKET } from './config'
import { extensionForPhotoBlob, makeThumbnail, preparePhotoBlob } from './preparePhotoBlob'
import { requireSupabase } from './supabase'

export type Photo = {
  id: string
  storage_path: string
  submitted_by: string | null
  created_at: string
  approved: boolean
  /** Foto em tamanho de exibição. */
  publicUrl: string
  /** Miniatura leve para grades (cai para a foto original se não existir). */
  thumbUrl: string
}

export const NOT_HOST_MESSAGE =
  'Sem permissão. Confira se o seu e-mail foi adicionado como anfitrião (supabase/add-host.sql).'

type PhotoRow = Omit<Photo, 'publicUrl' | 'thumbUrl'>

const PHOTO_SELECT = 'id, storage_path, submitted_by, created_at, approved'

export function thumbPathFor(storagePath: string): string {
  const id = storagePath.replace(/\.[^.]+$/, '')
  return `thumbs/${id}.jpg`
}

function withUrls(row: PhotoRow): Photo {
  const bucket = requireSupabase().storage.from(PHOTO_BUCKET)
  return {
    ...row,
    publicUrl: bucket.getPublicUrl(row.storage_path).data.publicUrl,
    thumbUrl: bucket.getPublicUrl(thumbPathFor(row.storage_path)).data.publicUrl,
  }
}

type ListOptions = { limit?: number; offset?: number }

async function listByApproval(approved: boolean, options: ListOptions): Promise<Photo[]> {
  const limit = options.limit ?? PAGE_SIZE
  const offset = options.offset ?? 0
  const { data, error } = await requireSupabase()
    .from('photos')
    .select(PHOTO_SELECT)
    .eq('approved', approved)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + limit - 1)
  if (error) throw error
  return ((data as PhotoRow[] | null) ?? []).map(withUrls)
}

/** Fotos publicadas, mais novas primeiro. */
export function listApprovedPhotos(options: ListOptions = {}): Promise<Photo[]> {
  return listByApproval(true, options)
}

/** Só o anfitrião enxerga as pendentes (garantido pelo RLS). */
export function listPendingPhotos(options: ListOptions = {}): Promise<Photo[]> {
  return listByApproval(false, { limit: 200, ...options })
}

/** Todas as fotos (publicadas e pendentes) em ordem cronológica. Uso do anfitrião (download). */
export async function listAllPhotos(): Promise<Photo[]> {
  const client = requireSupabase()
  const pageSize = 500
  const all: Photo[] = []
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client
      .from('photos')
      .select(PHOTO_SELECT)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1)
    if (error) throw error
    const rows = (data as PhotoRow[] | null) ?? []
    all.push(...rows.map(withUrls))
    if (rows.length < pageSize) return all
  }
}

export async function getRequireApproval(): Promise<boolean> {
  const { data, error } = await requireSupabase()
    .from('settings')
    .select('require_approval')
    .eq('id', true)
    .maybeSingle()
  if (error) throw error
  return Boolean((data as { require_approval?: boolean } | null)?.require_approval)
}

export async function setRequireApproval(value: boolean): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('settings')
    .update({ require_approval: value })
    .eq('id', true)
    .select('id')
  if (error) throw error
  if (!data || data.length === 0) throw new Error(NOT_HOST_MESSAGE)
}

export async function uploadPhoto(input: { file: File; submittedBy?: string }): Promise<void> {
  const blob = await preparePhotoBlob(input.file)
  const id = crypto.randomUUID()
  const path = `${id}.${extensionForPhotoBlob(blob)}`
  const client = requireSupabase()
  const bucket = client.storage.from(PHOTO_BUCKET)

  const { error: uploadError } = await bucket.upload(path, blob, {
    contentType: blob.type || 'image/jpeg',
    cacheControl: '31536000',
    upsert: false,
  })
  if (uploadError) throw uploadError

  // Miniatura é "melhor esforço": se falhar, a galeria usa a foto original.
  const thumb = await makeThumbnail(blob)
  if (thumb) {
    await bucket
      .upload(thumbPathFor(path), thumb, {
        contentType: 'image/jpeg',
        cacheControl: '31536000',
        upsert: false,
      })
      .catch(() => undefined)
  }

  // Sem .select(): o convidado não pode ler a própria linha se ela ficar pendente.
  const { error } = await client.from('photos').insert({
    id,
    storage_path: path,
    submitted_by: input.submittedBy?.trim().slice(0, 60) || null,
  })
  if (error) throw error
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

const BATCH_SIZE = 50

export async function approvePhotos(photoIds: string[]): Promise<void> {
  if (photoIds.length === 0) return
  const client = requireSupabase()
  let approvedCount = 0
  for (const ids of chunk(photoIds, BATCH_SIZE)) {
    const { data, error } = await client
      .from('photos')
      .update({ approved: true })
      .in('id', ids)
      .select('id')
    if (error) throw error
    approvedCount += data?.length ?? 0
  }
  if (approvedCount === 0) throw new Error(NOT_HOST_MESSAGE)
}

/** Apaga as fotos (linha no banco + arquivo e miniatura no storage). */
export async function removePhotos(photos: Photo[]): Promise<void> {
  if (photos.length === 0) return
  const client = requireSupabase()
  let removedCount = 0
  for (const group of chunk(photos, BATCH_SIZE)) {
    const { data, error } = await client
      .from('photos')
      .delete()
      .in(
        'id',
        group.map((photo) => photo.id),
      )
      .select('id')
    if (error) throw error

    const deleted = new Set(((data as { id: string }[] | null) ?? []).map((row) => row.id))
    removedCount += deleted.size
    const paths = group
      .filter((photo) => deleted.has(photo.id))
      .flatMap((photo) => [photo.storage_path, thumbPathFor(photo.storage_path)])
    if (paths.length > 0) {
      const { error: storageError } = await client.storage.from(PHOTO_BUCKET).remove(paths)
      if (storageError) throw storageError
    }
  }
  if (removedCount === 0) throw new Error(NOT_HOST_MESSAGE)
}

/** Avisa quando alguma foto muda (com debounce, para envios em lote). */
export function subscribeToPhotos(onChange: () => void): () => void {
  const client = requireSupabase()
  let timer: number | undefined
  const channel = client
    .channel(`photos-${crypto.randomUUID()}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'photos' }, () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(onChange, 400)
    })
    .subscribe()

  return () => {
    window.clearTimeout(timer)
    void client.removeChannel(channel)
  }
}
