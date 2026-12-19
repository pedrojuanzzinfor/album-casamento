import { MAX_PHOTO_BYTES, MAX_SOURCE_BYTES } from './config'
import { isLikelyImageFile } from './photoPicker'

export type HeicToJpeg = (blob: Blob) => Promise<Blob>

const WEB_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** Tentativas em ordem: qualidade boa primeiro, depois menores se passar do limite. */
const ATTEMPTS: ReadonlyArray<{ maxSide: number; quality: number }> = [
  { maxSide: 2048, quality: 0.85 },
  { maxSide: 1600, quality: 0.75 },
  { maxSide: 1280, quality: 0.7 },
]

export const THUMB_MAX_SIDE = 480
const THUMB_QUALITY = 0.72

export function isHeicLikeFile(file: File): boolean {
  return (
    file.type === 'image/heic' ||
    file.type === 'image/heif' ||
    /\.hei[cf]$/i.test(file.name)
  )
}

async function defaultHeicToJpeg(blob: Blob): Promise<Blob> {
  const { heicTo } = await import('heic-to')
  const converted = await heicTo({ blob, type: 'image/jpeg', quality: 0.85 })
  const jpeg = Array.isArray(converted) ? converted[0] : converted
  if (!(jpeg instanceof Blob)) {
    throw new Error('Conversão HEIC não retornou imagem.')
  }
  return jpeg.type ? jpeg : new Blob([jpeg], { type: 'image/jpeg' })
}

async function encodeJpeg(bitmap: ImageBitmap, maxSide: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Não foi possível processar a foto neste aparelho.')

  // Fundo branco para PNG com transparência não virar preto no JPEG.
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(bitmap, 0, 0, width, height)

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/jpeg', quality)
  })
  if (!blob) throw new Error('Não foi possível gerar a imagem.')
  return blob
}

/** Redimensiona para JPEG respeitando a orientação (EXIF). */
export async function resizeToJpeg(source: Blob, maxSide: number, quality: number): Promise<Blob> {
  const bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' })
  try {
    return await encodeJpeg(bitmap, maxSide, quality)
  } finally {
    bitmap.close()
  }
}

async function reencodeWithinLimit(source: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' })
  try {
    for (const attempt of ATTEMPTS) {
      const jpeg = await encodeJpeg(bitmap, attempt.maxSide, attempt.quality)
      if (jpeg.size <= MAX_PHOTO_BYTES) return jpeg
    }
    throw new Error('A foto continua grande demais após a compressão.')
  } finally {
    bitmap.close()
  }
}

/**
 * Prepara a foto para envio: HEIC vira JPEG e tudo é reduzido (máx. 2048 px),
 * o que mantém o álbum leve e cabe no plano gratuito do Supabase.
 */
export async function preparePhotoBlob(
  file: File,
  options: { heicToJpeg?: HeicToJpeg } = {},
): Promise<Blob> {
  if (!isLikelyImageFile(file)) {
    throw new Error('Envie apenas arquivos de imagem.')
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('Arquivo muito grande. Escolha uma foto menor que 30 MB.')
  }

  let working: Blob = file

  if (isHeicLikeFile(file)) {
    const heicToJpeg = options.heicToJpeg ?? defaultHeicToJpeg
    try {
      working = await heicToJpeg(file)
    } catch {
      throw new Error(
        'Não deu para converter essa foto (HEIC). No iPhone: Ajustes → Câmera → Formatos → "Mais compatível".',
      )
    }
  }

  try {
    return await reencodeWithinLimit(working)
  } catch (err) {
    // Navegador sem suporte a createImageBitmap/canvas: manda o original se já for leve e compatível.
    if (WEB_TYPES.includes(working.type) && working.size <= MAX_PHOTO_BYTES) {
      return working
    }
    throw err instanceof Error ? err : new Error('Não deu para ler essa foto.')
  }
}

/** Miniatura para a galeria (se falhar, devolve null e a galeria usa a foto original). */
export async function makeThumbnail(source: Blob): Promise<Blob | null> {
  try {
    return await resizeToJpeg(source, THUMB_MAX_SIDE, THUMB_QUALITY)
  } catch {
    return null
  }
}

export function extensionForPhotoBlob(blob: Blob): 'jpg' | 'png' | 'webp' {
  if (blob.type === 'image/png') return 'png'
  if (blob.type === 'image/webp') return 'webp'
  return 'jpg'
}
