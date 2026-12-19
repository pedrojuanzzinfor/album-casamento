import { describe, expect, it } from 'vitest'
import { extensionForPhotoBlob, isHeicLikeFile, preparePhotoBlob } from './preparePhotoBlob'

describe('isHeicLikeFile', () => {
  it('reconhece HEIC por MIME ou extensão', () => {
    expect(isHeicLikeFile(new File(['x'], 'a.jpg', { type: 'image/heic' }))).toBe(true)
    expect(isHeicLikeFile(new File(['x'], 'IMG_1.HEIF'))).toBe(true)
    expect(isHeicLikeFile(new File(['x'], 'a.jpg', { type: 'image/jpeg' }))).toBe(false)
  })
})

describe('preparePhotoBlob', () => {
  it('recusa arquivos que não são imagem', async () => {
    const pdf = new File(['x'], 'nota.pdf', { type: 'application/pdf' })
    await expect(preparePhotoBlob(pdf)).rejects.toThrow('apenas arquivos de imagem')
  })

  it('recusa arquivos gigantes', async () => {
    const big = new File([new Uint8Array(31 * 1024 * 1024)], 'foto.jpg', { type: 'image/jpeg' })
    await expect(preparePhotoBlob(big)).rejects.toThrow('muito grande')
  })

  it('explica quando a conversão HEIC falha', async () => {
    const heic = new File(['x'], 'IMG_1.heic', { type: 'image/heic' })
    await expect(
      preparePhotoBlob(heic, {
        heicToJpeg: async () => {
          throw new Error('falhou')
        },
      }),
    ).rejects.toThrow('HEIC')
  })
})

describe('extensionForPhotoBlob', () => {
  it('mapeia o tipo para a extensão', () => {
    expect(extensionForPhotoBlob(new Blob([], { type: 'image/png' }))).toBe('png')
    expect(extensionForPhotoBlob(new Blob([], { type: 'image/webp' }))).toBe('webp')
    expect(extensionForPhotoBlob(new Blob([], { type: 'image/jpeg' }))).toBe('jpg')
    expect(extensionForPhotoBlob(new Blob([]))).toBe('jpg')
  })
})
