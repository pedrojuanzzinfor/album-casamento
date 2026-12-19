import { listAllPhotos } from './photos'

function safeName(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
}

const DOWNLOAD_CONCURRENCY = 4

/** Baixa todas as fotos (publicadas e pendentes) num .zip. Devolve quantas fotos entraram. */
export async function downloadAllPhotosZip(
  onProgress: (done: number, total: number) => void,
): Promise<number> {
  const photos = await listAllPhotos()
  if (photos.length === 0) return 0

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
      const response = await fetch(photo.publicUrl)
      if (!response.ok) throw new Error(`Falha ao baixar uma foto (erro ${response.status}).`)
      const blob = await response.blob()
      const ext = photo.storage_path.split('.').pop() || 'jpg'
      const who = photo.submitted_by ? `-${safeName(photo.submitted_by)}` : ''
      zip.file(`${String(index + 1).padStart(4, '0')}${who}.${ext}`, blob)
      done += 1
      onProgress(done, photos.length)
    }
  }

  await Promise.all(Array.from({ length: DOWNLOAD_CONCURRENCY }, () => worker()))

  // JPEG já é comprimido: STORE evita gastar CPU à toa.
  const archive = await zip.generateAsync({ type: 'blob', compression: 'STORE' })
  const url = URL.createObjectURL(archive)
  const link = document.createElement('a')
  link.href = url
  link.download = 'fotos-casamento.zip'
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return photos.length
}
