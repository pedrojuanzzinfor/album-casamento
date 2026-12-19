function readEnv(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export const COUPLE_NAMES = readEnv(import.meta.env.VITE_COUPLE_NAMES) || 'Nosso casamento'
export const WEDDING_DATE = readEnv(import.meta.env.VITE_WEDDING_DATE)

export const PHOTO_BUCKET = 'wedding-photos'

/** Tamanho máximo da foto já comprimida (o bucket aceita até 6 MB). */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024
/** Arquivo original aceito antes de comprimir. */
export const MAX_SOURCE_BYTES = 30 * 1024 * 1024

export const PAGE_SIZE = 48

/** Máximo de fotos enviadas de uma vez (por seleção no celular). */
export const MAX_FILES_PER_UPLOAD = 20
