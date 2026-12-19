import { listAllPhotos, type Photo } from './photos'

function safeName(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
}

function extensionOf(photo: Photo): string {
  return photo.storage_path.split('.').pop() || 'jpg'
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

async function fetchPhotoBlob(photo: Photo): Promise<Blob> {
  const response = await fetch(photo.publicUrl)
  if (!response.ok) throw new Error(`Falha ao baixar uma foto (erro ${response.status}).`)
  return response.blob()
}

/** Baixa uma única foto (em tamanho de exibição, como foi guardada no álbum). */
export async function downloadSinglePhoto(photo: Photo): Promise<void> {
  const blob = await fetchPhotoBlob(photo)
  const who = photo.submitted_by ? `${safeName(photo.submitted_by)}-` : ''
  triggerDownload(blob, `foto-${who}${photo.id.slice(0, 8)}.${extensionOf(photo)}`)
}

const DOWNLOAD_CONCURRENCY = 4

/** Baixa as fotos informadas num único .zip (na ordem recebida). */
export async function downloadPhotosAsZip(
  photos: Photo[],
  filename: string,
  onProgress: (done: number, total: number) => void,
): Promise<void> {
  if (photos.length === 0) return

  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  const queue = [...photos.entries()]
  let done = 0
  onProgress(0, photos.length)

  async function worker(): Promise<void> {
    for (;;) {
      const next = queue.shift()
      if (!next) return
      const [index, photo] = next
      const blob = await fetchPhotoBlob(photo)
      const who = photo.submitted_by ? `-${safeName(photo.submitted_by)}` : ''
      zip.file(`${String(index + 1).padStart(4, '0')}${who}.${extensionOf(photo)}`, blob)
      done += 1
      onProgress(done, photos.length)
    }
  }

  await Promise.all(Array.from({ length: DOWNLOAD_CONCURRENCY }, () => worker()))

  // JPEG já é comprimido: STORE evita gastar CPU à toa.
  const archive = await zip.generateAsync({ type: 'blob', compression: 'STORE' })
  triggerDownload(archive, filename)
}

/** Baixa todas as fotos (publicadas e pendentes) em ordem cronológica. Devolve quantas entraram. */
export async function downloadAllPhotosZip(
  onProgress: (done: number, total: number) => void,
): Promise<number> {
  const photos = await listAllPhotos()
  if (photos.length === 0) return 0
  await downloadPhotosAsZip(photos, 'fotos-casamento.zip', onProgress)
  return photos.length
}
